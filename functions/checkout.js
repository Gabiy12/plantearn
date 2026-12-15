import { createHmac, timingSafeEqual, createHash } from "node:crypto";
import { getFirestore } from "firebase-admin/firestore";
import { defineSecret, defineString } from "firebase-functions/params";
import { onCall, onRequest, HttpsError } from "firebase-functions/v2/https";
import { quoteCoins, quotePurchase, deliverPurchase } from "./purchases.js";

const api = defineSecret("PAYMONGO_SECRET_KEY"),
  signing = defineSecret("PAYMONGO_WEBHOOK_SECRET");
const site = defineString("FARM_PUBLIC_URL", { default: "" });
async function provider(path, body) {
  const response = await fetch(
    "https://api.paymongo.com/v1/checkout_sessions" + path,
    {
      method: body ? "POST" : "GET",
      headers: {
        Authorization:
          "Basic " + Buffer.from(api.value() + ":").toString("base64"),
        "Content-Type": "application/json",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!response.ok)
    throw new HttpsError(
      "unavailable",
      "The payment provider is unavailable. Try again later.",
    );
  return (await response.json()).data;
}
function checkoutUrl(session) {
  const url = new URL(session.attributes.checkout_url);
  if (url.protocol !== "https:" || url.hostname !== "checkout.paymongo.com")
    throw Error("Invalid checkout URL");
  return url.href;
}
function lockFor(db, uid, id) {
  return db.collection("checkoutLocks").doc(
    createHash("sha256")
      .update(JSON.stringify([uid, id]))
      .digest("hex"),
  );
}
export async function fulfillPaidSession(db, session, live) {
  const attr = session.attributes,
    orderId = attr.reference_number;
  if (!/^[a-zA-Z0-9]{20}$/.test(orderId)) return false;
  const orderRef = db.collection("pesoOrders").doc(orderId);
  return db.runTransaction(async (tx) => {
    const order = (await tx.get(orderRef)).data();
    if (!order) return false;
    if (order.status === "paid") return true;
    const payment = attr.payments?.find(
      (p) =>
        p.attributes?.status === "paid" &&
        p.attributes.currency === "PHP" &&
        p.attributes.amount === order.amount,
    );
    if (
      order.status !== "open" ||
      order.session !== session.id ||
      order.live !== live ||
      !payment
    )
      throw Error("Payment confirmation does not match order");
    const farmRef = db.collection("farms").doc(order.uid),
      lock = lockFor(db, order.uid, order.id);
    const [farm, locked] = await tx.getAll(farmRef, lock);
    if (!farm.exists || locked.data()?.orderId !== orderId)
      throw Error("Order reservation unavailable");
    const next = deliverPurchase(farm.data(), order);
    if (order.credit) next.lastCoinOrder = { id: orderId, credit: order.credit };
    if (order.id === "plots")
      next.reservedPlots = Math.max(0, (next.reservedPlots ?? 1) - 1);
    tx.set(farmRef, next);
    tx.update(orderRef, {
      status: "paid",
      paymentId: payment.id,
      paidAt: Date.now(),
    });
    tx.delete(lock);
    tx.create(farmRef.collection("actions").doc("php-" + orderId), {
      uid: order.uid,
      type: "pesoPurchase",
      id: order.id,
      currency: "PHP",
      centavos: order.amount,
      ...(order.credit ? { amount: order.credit, previousBalance: farm.get("coins"),
        updatedBalance: next.coins, coinsPerPeso: order.coinsPerPeso } : {}),
      time: Date.now(),
    });
    return true;
  });
}
export function signedEvent(raw, header, secret, live) {
  const fields = Object.fromEntries(
    (header || "").split(",").map((p) => p.trim().split("=")),
  );
  const sig = fields[live ? "li" : "te"];
  if (!/^\d+$/.test(fields.t) || !/^[0-9a-f]{64}$/i.test(sig || ""))
    return false;
  const mac = createHmac("sha256", secret)
    .update(fields.t + ".")
    .update(raw)
    .digest();
  return timingSafeEqual(mac, Buffer.from(sig, "hex"));
}
export const paymongoWebhook = onRequest(
  { secrets: [api, signing] },
  async (req, res) => {
    if (req.method !== "POST") {
      res.sendStatus(405);
      return;
    }
    const live = api.value().startsWith("sk_live_");
    if (
      !signedEvent(
        req.rawBody,
        req.get("Paymongo-Signature"),
        signing.value(),
        live,
      )
    ) {
      res.sendStatus(401);
      return;
    }
    const event = req.body?.data?.attributes ?? req.body?.data;
    if (
      event?.type === "checkout_session.payment.paid" &&
      event.livemode === live
    ) {
      try {
        await fulfillPaidSession(getFirestore(), event.data, live);
      } catch {
        res.sendStatus(503);
        return;
      }
    }
    res.sendStatus(200);
  },
);
export const createCheckout = onCall({ secrets: [api] }, async (req) => {
  if (!req.auth?.token.email_verified)
    throw new HttpsError("unauthenticated", "Sign in to a verified farm.");
  if (!site.value() || !api.value())
    throw new HttpsError(
      "failed-precondition",
      "Peso checkout has not been connected.",
    );
  const origin = new URL(site.value()).origin;
  if (!origin.startsWith("https://"))
    throw new HttpsError(
      "failed-precondition",
      "Configure the public HTTPS game address.",
    );
  const uid = req.auth.uid,
    { id, amount } = req.data,
    db = getFirestore(),
    live = api.value().startsWith("sk_live_");
  if (typeof id !== "string" || !/^[a-z0-9_-]{1,50}$/.test(id))
    throw new HttpsError("invalid-argument", "Invalid item.");
  if (id === "plots" || id.startsWith("seed-"))
    throw new HttpsError("failed-precondition","Use gameplay points in Chests and barn.");
  const farmRef = db.collection("farms").doc(uid),
    lock = lockFor(db, uid, id);
  async function release(orderRef, status) {
    await db.runTransaction(async (tx) => {
      const [current, held, farm] = await tx.getAll(orderRef, lock, farmRef);
      if (
        current.data()?.status === "paid" ||
        held.data()?.orderId !== orderRef.id
      )
        return;
      tx.update(orderRef, { status });
      tx.delete(lock);
      if (id === "plots")
        tx.update(farmRef, {
          reservedPlots: Math.max(0, (farm.data().reservedPlots ?? 1) - 1),
        });
    });
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    const fresh = db.collection("pesoOrders").doc();
    const result = await db.runTransaction(async (tx) => {
      const [held, farm, item, prices, cfg, conversion] = await tx.getAll(
        lock,
        farmRef,
        db.doc("plants/" + id),
        db.doc("shop/prices"),
        db.doc("settings/game"),
        db.doc("shop/conversion"),
      );
      if (!farm.exists)
        throw new HttpsError("failed-precondition", "Open your farm first.");
      let quote;
      try {
        quote = id === "plantcoins"
          ? quoteCoins(amount, req.data.coinsPerPeso, conversion.get("coinsPerPeso") ?? 100)
          : quotePurchase(
          id,
          amount,
          item.data(),
          prices.data(),
          Date.now(),
        );
      } catch (e) {
        throw new HttpsError("failed-precondition", e.message);
      }
      if (held.exists) {
        const ref = db.collection("pesoOrders").doc(held.get("orderId"));
        return { ref, order: (await tx.get(ref)).data(), existing: true, credit: quote.credit };
      }
      if (id === "plots") {
        if (farm.data().plots.length >= (cfg.data()?.maxPlots ?? 18))
          throw new HttpsError(
            "failed-precondition",
            "Your farm has reached its plot limit.",
          );
        tx.update(farmRef, { reservedPlots: 1 });
      }
      const order = {
        ...quote,
        uid,
        live,
        status: "creating",
        created: Date.now(),
      };
      tx.create(fresh, order);
      tx.create(lock, { orderId: fresh.id });
      return { ref: fresh, order, existing: false };
    });
    const { ref, order } = result;
    if (result.existing) {
      if (order.status === "creating") {
        if (Date.now() - order.created < 60000)
          throw new HttpsError(
            "aborted",
            "Checkout is opening. Try again shortly.",
          );
        await release(ref, "abandoned");
        continue;
      }
      const session = await provider("/" + encodeURIComponent(order.session));
      if (
        session.attributes.payments?.some(
          (p) => p.attributes?.status === "paid",
        )
      ) {
        await fulfillPaidSession(db, session, live);
        return { fulfilled: true };
      }
      if (session.attributes.status === "expired") {
        await release(ref, "expired");
        continue;
      }
      if (order.amount !== amount || order.credit !== result.credit) {
        await provider("/" + encodeURIComponent(order.session) + "/expire", {});
        await release(ref, "expired");
        continue;
      }
      return { url: checkoutUrl(session) };
    }
    try {
      const session = await provider("", {
        data: {
          attributes: {
            line_items: [
              {
                name: order.name,
                amount: order.amount,
                currency: "PHP",
                quantity: 1,
              },
            ],
            reference_number: ref.id,
            description: "PlantEarn digital farm item",
            payment_method_types: ["gcash"],
            success_url: origin + "/?checkout=return" + (order.credit ? "&coinOrder=" + ref.id : ""),
            cancel_url: origin + "/?checkout=cancel",
          },
        },
      });
      const url = checkoutUrl(session);
      await db.runTransaction(async (tx) => {
        if ((await tx.get(ref)).get("status") !== "creating")
          throw Error("Order expired");
        tx.update(ref, { session: session.id, status: "open" });
      });
      return { url };
    } catch (e) {
      await release(ref, "failed");
      throw e;
    }
  }
  throw new HttpsError("aborted", "Please reopen checkout.");
});
