import { initializeApp } from "firebase-admin/app";
import { createHash, randomInt } from "node:crypto";
import { prepare, bonus, tiers } from "./legends.js";
import { AggregateField, FieldPath, getFirestore } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { catalog, newFarm, act, defaultPesoPrices } from "./game.js";
initializeApp();
export { createCheckout, paymongoWebhook } from "./checkout.js";
export { rewardWithdrawal } from "./withdrawals.js";
const db = getFirestore();
export const replenishWater = onSchedule({schedule:"0 0 * * *",timeZone:"Asia/Manila"}, async () => {
  let cursor;
  do {
    let query=db.collection("farms").orderBy(FieldPath.documentId()).limit(100);
    if(cursor) query=query.startAfter(cursor);
    const page=await query.get();
    await Promise.all(page.docs.map(doc=>db.runTransaction(async tx=>{
      const farm=(await tx.get(doc.ref)).data();
      if(!farm) return;
      const previous=farm.waterDay;
      prepare(farm,Date.now());
      if(previous!==farm.waterDay) tx.update(doc.ref,{waterDay:farm.waterDay,dailyWater:farm.dailyWater});
    })));
    cursor=page.size===100?page.docs.at(-1).id:null;
  } while(cursor);
});
async function historicalEarnings(tx, ref) {
  const rewards = ref.collection("actions").where("type", "in", ["harvest", "claim"]);
  const totals = await tx.get(rewards.aggregate({ earned: AggregateField.sum("amount") }));
  return totals.data().earned;
}

async function includeLegacyFarms() {
  const marker = db.doc("migrations/lifetimeEarnings");
  const state = (await marker.get()).data();
  if (state?.complete) return;
  let cursor = state?.cursor;
  while (true) {
    let page = db.collection("farms").orderBy(FieldPath.documentId()).limit(50).select("lifetimeEarnings");
    if (cursor) page = page.startAfter(cursor);
    const farms = await page.get();
    await Promise.all(farms.docs.filter(doc => doc.get("lifetimeEarnings") == null).map(doc =>
      db.runTransaction(async tx => {
        const farm = await tx.get(doc.ref);
        if (farm.exists && farm.get("lifetimeEarnings") == null)
          tx.update(doc.ref, { lifetimeEarnings: await historicalEarnings(tx, doc.ref) });
      })
    ));
    if (farms.size < 50) {
      await marker.set({ complete: true }, { merge: true });
      return;
    }
    cursor = farms.docs.at(-1).id;
    await marker.set({ cursor }, { merge: true });
  }
}
function user(req, admin = false) {
  if (!req.auth?.token.email_verified || (admin && !req.auth.token.admin))
    throw new HttpsError("permission-denied", "Verified account required.");
  return req.auth.uid;
}
export const farmAction = onCall(async (req) => {
  const uid = user(req),
    ref = db.doc("farms/" + uid),
    a = req.data;
  if (!/^[a-f0-9-]{36}$/.test(a.requestId))
    throw new HttpsError("invalid-argument", "Invalid request ID.");
  return db.runTransaction(async (tx) => {
    const receipt = ref.collection("actions").doc(a.requestId);
    const [snapshot, prior, settings] = await tx.getAll(
      ref,
      receipt,
      db.doc("settings/game"),
    );
    if (prior.exists) return { now: Date.now(), result:prior.get("result")??null };
    const cfg = settings.data() ?? {};
    if (a.type === "join") {
      if (!snapshot.exists) {
        const farm = newFarm({starterPlots:4});
        farm.inventory = {};
        farm.economyVersion = 2;
        prepare(farm,Date.now());
        tx.create(ref, farm);
      } else {
        const farm=snapshot.data();
        prepare(farm,Date.now());
        tx.update(ref,{dailyWater:farm.dailyWater,capacity:farm.capacity,waterDay:farm.waterDay,barnLevel:farm.barnLevel});
      }
      return { now: Date.now() };
    }
    if (!snapshot.exists)
      throw new HttpsError("failed-precondition", "Open your farm first.");
    const items = { ...catalog };
    if (a.type === "openChest" || a.type === "buyChest") {
      const seeds = await tx.get(db.collection("plants").orderBy(FieldPath.documentId()).startAt("seed-").endAt("seed-\uf8ff"));
      seeds.forEach(doc => { items[doc.id] = doc.data(); });
    } else if (typeof a.id === "string" && /^[a-z0-9_-]{1,50}$/.test(a.id)) {
      const doc = await tx.get(db.doc("plants/" + a.id));
      if (doc.exists) items[a.id] = doc.data();
    }
    let next;
    const now = Date.now();
    try {
      const farm = snapshot.data();
      farm.lifetimeEarnings ??= await historicalEarnings(tx, ref);
      next = act(farm, a, items, now, cfg, randomInt);
    } catch (e) {
      throw new HttpsError("failed-precondition", e.message);
    }
    tx.set(ref, next);
    let balance=snapshot.get("coins");
    snapshot.get("plots").forEach((crop,index)=>{
      if(!crop?.legends || next.plots[index]!==null) return;
      const extra=bonus(crop.reward,next.barnLevel), total=crop.reward+extra;
      tx.create(receipt.collection("harvests").doc(String(index)),{
        uid,plotIndex:index,plant:crop.id,rarity:crop.rarity,time:now,transactionId:a.requestId,
        originalCost:crop.cost,base:crop.reward,bonus:extra,barnLevel:next.barnLevel,
        reward:total,net:total-crop.cost,previousBalance:balance,updatedBalance:balance+total
      });
      balance+=total;
    });
    const result={amount:next.coins-snapshot.get("coins"), discovered:a.type==="openChest"?Object.keys(next.inventory).find(id=>next.inventory[id]>(snapshot.get("inventory")[id]??0))??null:null};
    tx.create(receipt, {
      result,
      type: a.type,
      relatedId: a.id ?? null,
      plotIndex: a.index ?? null,
      previousBalance: snapshot.data().coins,
      updatedBalance: next.coins,
      status: "completed",
      uid,
      time: now,
      amount: next.coins - snapshot.data().coins,
    });
    return { now,result };
  });
});
const integer = (v, min, max) =>
  Number.isSafeInteger(v) && v >= min && v <= max;
export const farmStandings = onCall(async (req) => {
  const uid = user(req);
  const board = req.data?.board;
  const field = board === "harvest" ? "counts.harvest" : board === "xp" ? "xp" : "lifetimeEarnings";
  if (field === "lifetimeEarnings") await includeLegacyFarms();
  const farms = db.collection("farms");
  const [top, own] = await Promise.all([
    farms.orderBy(field, "desc").limit(25).get(),
    farms.doc(uid).get(),
  ]);
  if (!own.exists)
    throw new HttpsError("failed-precondition", "Open your farm first.");
  const score = own.get(field) ?? 0;
  const above = await farms.where(field, ">", score).count().get();
  let previous = -1,
    rank = 0;
  const rows = top.docs.map((farm, i) => {
    const points = farm.get(field);
    if (previous !== points) {
      rank = i + 1;
      previous = points;
    }
    const alias = createHash("sha256")
      .update(farm.id)
      .digest("hex")
      .slice(0, 8)
      .toUpperCase();
    return {
      name: farm.id === uid ? "Your farm" : "Farmer " + alias,
      score: points,
      rank,
    };
  });
  return { rows, personal: { rank: above.data().count + 1, score } };
});
export const manageGame = onCall(async (req) => {
  const admin = user(req, true),
    a = req.data;
  const fail = () => {
    throw new HttpsError("invalid-argument", "Invalid management settings.");
  };
  if (a.type === "conversion") {
    if (!integer(a.coinsPerPeso, 1, 1000000)) fail();
    const rate = db.doc("shop/conversion");
    await db.runTransaction(async tx => {
      const previous = await tx.get(rate);
      tx.set(rate, { coinsPerPeso: a.coinsPerPeso });
      tx.create(db.collection("adminAudit").doc(), {
        admin, type: a.type, time: Date.now(),
        previous: previous.get("coinsPerPeso") ?? 100,
        coinsPerPeso: a.coinsPerPeso,
      });
    });
  } else if (a.type==="adjustPoints") {
    if(typeof a.uid!=="string" || !/^[^/]{1,128}$/.test(a.uid) || !integer(a.amount,-100000000,100000000) || !a.amount || !/^[a-f0-9-]{36}$/.test(a.key) || typeof a.reason!=="string" || !a.reason.trim() || a.reason.length>160) fail();
    const ref=db.collection("farms").doc(a.uid), receipt=ref.collection("actions").doc(a.key);
    await db.runTransaction(async tx=>{
      const [farm,prior]=await tx.getAll(ref,receipt);
      if(prior.exists) return;
      if(!farm.exists) fail();
      const previous=farm.get("coins"), balance=previous+a.amount;
      if(!Number.isSafeInteger(balance)||balance<0) fail();
      const time=Date.now();
      tx.update(ref,{coins:balance,history:[{label:a.reason,amount:a.amount,time},...farm.get("history")].slice(0,50)});
      tx.create(receipt,{admin,uid:a.uid,type:a.type,description:a.reason,amount:a.amount,previousBalance:previous,updatedBalance:balance,time,status:"completed"});
    });
  } else if (a.type === "publish") {
    const p = a.item;
    if (
      typeof a.id !== "string" || !/^[a-z0-9_-]{1,50}$/.test(a.id) ||
      Object.hasOwn(Object.prototype,a.id) ||
      typeof p?.name !== "string" || !p.name.trim() ||
      typeof p.available !== "boolean" ||
      (a.id.startsWith("seed-") && (p.kind !== "plant" || !Object.hasOwn(tiers,p.rarity))) ||
      p.name.length > 80 ||
      !["plant", "decor", "upgrade", "theme"].includes(p.kind) ||
      !integer(p.price, 0, 1e9) ||
      !integer(p.reward, 0, 1e8) ||
      !integer(p.duration, 1, 31536000) ||
      !integer(p.water, 0, 100) ||
      !Array.isArray(p.stages) ||
      p.stages.length !== 4 ||
      p.stages[0] !== 0 ||
      p.stages[3] !== 1 ||
      !(0 < p.stages[1] && p.stages[1] < p.stages[2] && p.stages[2] < 1) ||
      (a.id === "starter" && (p.reward !== 50 || p.kind !== "plant"))
    )
      fail();
    await db.runTransaction(async tx => {
      const ref = db.collection("plants").doc(a.id);
      const existing = (await tx.get(ref)).data() ?? catalog[a.id];
      if (a.create && existing) throw new HttpsError("already-exists","Choose a unique catalog ID.");
      if (existing && existing.kind !== p.kind) fail();
      tx.set(ref,p);
      tx.create(db.collection("adminAudit").doc(), {
        admin, type:"publish", id:a.id, time:Date.now(), available:p.available, name:p.name,
      });
    });
  } else if (a.type === "pesoPrices") {
    const prices = { ...defaultPesoPrices };
    for (const k of Object.keys(prices)) {
      const v = a.prices?.[k];
      if (
        (v !== null && !integer(v, 100, 10000000)) ||
        (v === null && ["Common", "Plot"].includes(k))
      )
        fail();
      prices[k] = v;
    }
    await db.doc("shop/prices").set(prices);
  } else if (a.type === "settings") {
    if (
      !integer(a.starterPlots, 1, 18) ||
      !integer(a.maxPlots, a.starterPlots, 18) ||
      !integer(a.budget, 0, 1e9)
    )
      fail();
    await db.runTransaction(async (tx) => {
      const ref = db.doc("settings/game");
      const current = await tx.get(ref);
      if (a.budget < (current.data()?.allocated ?? 0)) fail();
      tx.set(
        ref,
        {
          starterPlots: a.starterPlots,
          maxPlots: a.maxPlots,
          budget: a.budget,
          redemption: false,
        },
        { merge: true },
      );
    });
  } else if (a.type === "event") {
    if (!a.name || !Number.isFinite(a.until) || a.until <= Date.now()) fail();
    await db
      .collection("events")
      .add({ name: String(a.name).slice(0, 100), until: a.until });
  } else if (a.type === "grant") {
    if (
      !/^[a-z0-9_-]{1,50}$/.test(a.id) ||
      a.id === "starter" ||
      !integer(a.qty, 1, 100) ||
      !/^[a-f0-9-]{36}$/.test(a.batch)
    )
      fail();
    const item = (await db.doc("plants/" + a.id).get()).data() ?? catalog[a.id];
    if (!item || !["plant", "decor", "theme"].includes(item.kind)) fail();
    let ids = a.users;
    if (a.all) {
      let farms = db.collection("farms").orderBy("__name__");
      if (a.cursor) farms = farms.startAfter(a.cursor);
      const page = await farms.limit(50).get();
      ids = page.docs.map((d) => d.id);
    }
    if (!Array.isArray(ids) || ids.length > 100) fail();
    await Promise.all(
      ids.map((uid) =>
        db.runTransaction(async (tx) => {
          if (typeof uid !== "string" || uid.includes("/") || !uid) fail();
          const ref = db.doc("farms/" + uid),
            log = ref.collection("actions").doc(a.batch),
            [f, l] = await tx.getAll(ref, log);
          if (l.exists || !f.exists) return;
          const inv = f.data().inventory;
          inv[a.id] = (inv[a.id] ?? 0) + a.qty;
          tx.update(ref, { inventory: inv });
          tx.create(log, {
            type: "grant",
            admin,
            uid,
            id: a.id,
            qty: a.qty,
            time: Date.now(),
          });
        }),
      ),
    );
    return { cursor: a.all && ids.length === 50 ? ids.at(-1) : null };
  } else fail();
  return { ok: true };
});
