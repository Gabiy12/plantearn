import assert from "node:assert/strict";
import { createRequire } from "node:module";
const serverRequire = createRequire(
  new URL("../functions/package.json", import.meta.url),
);
import { randomUUID } from "node:crypto";
import { createHmac } from "node:crypto";
if (
  process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:8087" ||
  process.env.FIREBASE_AUTH_EMULATOR_HOST !== "127.0.0.1:9097" ||
  process.env.GCLOUD_PROJECT !== "demo-plantearn"
)
  throw Error("Use the local demo-plantearn emulators.");
const { farmAction, manageGame, farmStandings, rewardWithdrawal } =
  await import("../functions/index.js");
const { getFirestore } = serverRequire("firebase-admin/firestore");
const { getAuth } = serverRequire("firebase-admin/auth");
const db = getFirestore(),
  uid = randomUUID(),
  auth = { uid, token: { email_verified: true } },
  admin = { uid: "test-admin", token: { email_verified: true, admin: true } };
const call = (type, data = {}, a = auth) =>
  farmAction.run({ auth: a, data: { type, requestId: randomUUID(), ...data } });
const manage = (data) => manageGame.run({ auth: admin, data });
const pricing = {
  Plot: 15000,
  Common: 2000,
  Uncommon: 3300,
  Rare: null,
  Epic: null,
  Legendary: null,
};
await manage({ type: "pesoPrices", prices: pricing });
assert.deepEqual((await db.doc("shop/prices").get()).data(), pricing);
await assert.rejects(
  manageGame.run({ auth, data: { type: "pesoPrices", prices: pricing } }),
);
await assert.rejects(call("join", {}, null));
await assert.rejects(
  call("join", {}, { uid, token: { email_verified: false } }),
);
await Promise.all([call("join"), call("join")]);
const farm = db.doc("farms/" + uid),
  read = async () => (await farm.get()).data();
assert.deepEqual((await read()).inventory, {});
assert.equal((await read()).plots.length,4);
assert.equal((await read()).dailyWater,10);
// Existing starter seeds remain playable after migration.
await farm.update({inventory:{starter:1},economyVersion:1});
await call("plant", { index: 0, id: "starter" });
await call("water", { index: 0 });
await assert.rejects(
  call("harvest", { index: 0, now: Date.now() + 1e9, reward: 999999 }),
);
const f = await read();
f.plots[0].start -= 61000;
await farm.update({ plots: f.plots });
const requestId = randomUUID();
await Promise.all([
  call("harvest", { index: 0, requestId }),
  call("harvest", { index: 0, requestId }),
]);
assert.equal((await read()).coins, 50);
await assert.rejects(call("harvest", { index: 0 }));
await assert.rejects(
  manageGame.run({
    auth,
    data: { type: "settings", starterPlots: 12, maxPlots: 15, budget: 0 },
  }),
);
const allocated = (await db.doc("settings/game").get()).data()?.allocated ?? 0;
await manage({
  type: "settings",
  starterPlots: 6,
  maxPlots: 18,
  budget: allocated + 10000,
});
const payout = (actor, data) => rewardWithdrawal.run({ auth: actor, data });
const policy = {
  type: "policy",
  terms: "Local funded promotional test.",
  authorized: true,
};
await payout(admin, { ...policy, enabled: false });
const request = {
  type: "request",
  key: randomUUID(),
  method: "gcash",
  destination: "09170000000",
  amount: 6000,
};
await assert.rejects(payout(auth, request));
await payout(admin, { ...policy, enabled: true });
const rewardGrant = { type: "grant", uid, key: randomUUID(), amount: 10000 };
await assert.rejects(payout(auth, rewardGrant));
await Promise.all([payout(admin, rewardGrant), payout(admin, rewardGrant)]);
await assert.rejects(payout(admin, { ...rewardGrant, key: randomUUID(), amount: 1 }));
await assert.rejects(payout(auth, { ...request, destination: "bad" }));
const parallel = await Promise.allSettled([
  payout(auth, request),
  payout(auth, { ...request, key: randomUUID() }),
]);
assert.equal(parallel.filter((v) => v.status === "fulfilled").length, 1);
const id = parallel.find((v) => v.status === "fulfilled").value.id;
await assert.rejects(
  payout(admin, { type: "paid", id, reference: "premature" }),
);
await payout(admin, { type: "claim", id });
await assert.rejects(
  payout(
    { ...admin, uid: "another-admin" },
    { type: "paid", id, reference: "wrong-operator" },
  ),
);
await payout(admin, { type: "paid", id, reference: "GC-" + uid });
await payout(admin, { type: "paid", id, reference: "GC-" + uid });
const wallet = db.doc("rewardWallets/" + uid);
assert.deepEqual((await wallet.get()).data(), { available: 4000, held: 0 });
for (const [method, destination] of [
  ["gcash","09170000001"],
  ["maya", "+639170000000"],
  ["paypal", "farmer@example.test"],
]) {
  const data = {
    ...request,
    key: randomUUID(),
    amount: 4000,
    method,
    destination,
  };
  const { id } = await payout(auth, data);
  assert.equal((await payout(auth, data)).id, id);
  await payout(admin, { type: "claim", id });
  if(method==="gcash")await assert.rejects(payout(admin,{type:"paid",id,reference:"GC-"+uid}));
  await payout(admin, { type: "reject", id, reason: "Test rejection" });
  assert.deepEqual((await wallet.get()).data(), { available: 4000, held: 0 });
}
assert.equal((await read()).coins, 50);
await manage({
  type: "publish",
  id: "testplant",
  item: {
    name: "Mint",
    kind: "plant",
    price: 25,
    reward: 10,
    duration: 2,
    water: 1,
    rarity: "Free",
    available: true,
    stages: [0, 0.1, 0.5, 1],
  },
});
await call("buy", { id: "testplant" });
await farm.update({ "counts.plant": 3 });
await call("claim", { id: "plant" });
assert.equal((await read()).lifetimeEarnings, 250);
const { FieldValue } = serverRequire("firebase-admin/firestore");
await farm.update({ lifetimeEarnings: FieldValue.delete() });
await db.doc("migrations/lifetimeEarnings").delete();
const earned = await farmStandings.run({ auth, data: { board: "earnings" } });
assert.equal(earned.personal.score, 250);
assert.ok(earned.rows.every((row, i, rows) => !i || row.score <= rows[i - 1].score));
const board = await farmStandings.run({ auth, data: { board: "harvest" } });
assert.equal(board.personal.score, 1);
assert.ok(board.personal.rank >= 1);
assert.ok(board.rows.every((v, i, rows) => !i || v.score <= rows[i - 1].score));
await assert.rejects(farmStandings.run({ data: { board: "xp" } }));
const { createCheckout, fulfillPaidSession, signedEvent } =
  await import("../functions/checkout.js");
process.env.PAYMONGO_SECRET_KEY = "sk_test_local_fixture";
process.env.FARM_PUBLIC_URL = "https://example.test";
const originalFetch = globalThis.fetch;
const checkoutId = "cs_local_" + randomUUID();
let checkoutSession,
  providerCalls = 0;
globalThis.fetch = async (url, options) => {
  if (!String(url).startsWith("https://api.paymongo.com/"))
    return originalFetch(url, options);
  if (options.method === "POST") {
    providerCalls++;
    const a = JSON.parse(options.body).data.attributes;
    assert.equal(a.line_items[0].amount, 2000);
    checkoutSession = {
      id: checkoutId,
      attributes: {
        reference_number: a.reference_number,
        checkout_url: "https://checkout.paymongo.com/local",
        status: "active",
        payments: [],
      },
    };
  }
  return Response.json({ data: checkoutSession });
};
try {
  const checkout = () =>
    createCheckout.run({ auth, data: { id: "carrots", amount: 2000 } });
  await assert.rejects(
    createCheckout.run({ auth, data: { id: "plots", amount: 1 } }),
  );
  await checkout();
  await checkout();
  assert.equal(providerCalls, 1);
  assert.equal((await read()).plots.length, 4);
  const payment = {
    id: "pay_fixture",
    attributes: { status: "paid", currency: "PHP", amount: 1999 },
  };
  checkoutSession.attributes.payments = [payment];
  await assert.rejects(fulfillPaidSession(db, checkoutSession, false));
  payment.attributes.amount = 2000;
  await Promise.all([
    fulfillPaidSession(db, checkoutSession, false),
    fulfillPaidSession(db, checkoutSession, false),
  ]);
  assert.equal((await read()).inventory.carrots, 1);
  assert.equal((await read()).plots.length, 4);
  const rate = (await db.doc("shop/conversion").get()).get("coinsPerPeso") ?? 100;
  const pack = coinsPerPeso => createCheckout.run({
    auth, data: { id:"plantcoins", amount:2000, coinsPerPeso },
  });
  await assert.rejects(pack(rate+1));
  const before = await read();
  await pack(rate);
  assert.equal((await read()).coins, before.coins);
  checkoutSession.attributes.payments = [{...payment, id:"pay_coins"}];
  await Promise.all([fulfillPaidSession(db, checkoutSession, false), fulfillPaidSession(db, checkoutSession, false)]);
  const credited = await read();
  assert.equal(credited.coins, before.coins + 2000*rate);
  assert.equal(credited.lifetimeEarnings, before.lifetimeEarnings);
  assert.equal(credited.history[0].amount, 2000*rate);
} finally {
  globalThis.fetch = originalFetch;
}
const raw = Buffer.from('{"event":"fixture"}'),
  secret = "local-signature-test",
  t = String(Math.floor(Date.now() / 1000));
const sig = createHmac("sha256", secret)
  .update(t + ".")
  .update(raw)
  .digest("hex");
assert.ok(signedEvent(raw, "t=" + t + ",te=" + sig, secret, false));
assert.equal(signedEvent(raw, "t=" + t + ",te=" + sig, secret, true), false);
assert.equal((await read()).coins, 225 + (await read()).lastCoinOrder.credit);
const grant = {
  type: "grant",
  id: "testplant",
  qty: 2,
  all: true,
  batch: randomUUID(),
};
await manage(grant);
await manage(grant);
assert.equal((await read()).inventory.testplant, 3);
const email = uid + "@example.test",
  password = "test-only-password";
await getAuth().createUser({ uid, email, password, emailVerified: true });
const signed = await fetch(
  "http://127.0.0.1:9097/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo",
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  },
);
const { idToken } = await signed.json();
assert.ok(idToken);
const base =
    "http://127.0.0.1:8087/v1/projects/demo-plantearn/databases/(default)/documents/",
  headers = {
    Authorization: "Bearer " + idToken,
    "Content-Type": "application/json",
  };
assert.equal((await fetch(base + "farms/" + uid, { headers })).status, 200);
assert.equal(
  (
    await fetch(base + "farms/" + uid, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ fields: { coins: { integerValue: "999" } } }),
    })
  ).status,
  403,
);
assert.equal(
  (await fetch(base + "farms/another-farmer", { headers })).status,
  403,
);
assert.equal((await fetch(base + "settings/game", { headers })).status, 403);
assert.equal((await fetch(base+"payoutRequests/"+id,{headers})).status,403);
assert.equal((await fetch(base+"rewardWallets/"+uid,{headers})).status,200);
assert.equal((await fetch(base+"rewardWallets/another-farmer",{headers})).status,403);
console.log(
  "Emulator checks passed: verified grants, concurrent joins and harvests, authoritative cycles, admin publishing and distributions, owner reads and denied client writes.",
);
