import { createHash } from "node:crypto";
import { getFirestore } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";

const methods = ["gcash", "maya", "paypal"];
function requireValue(ok, message) {
  if (!ok) throw new HttpsError("failed-precondition", message);
}
function validAmount(amount) {
  return Number.isSafeInteger(amount) && amount > 0 && amount <= 1e9;
}
function accountFor(method, input) {
  requireValue(
    methods.includes(method) &&
      typeof input === "string" &&
      input.length <= 254,
    "Choose a valid payout account.",
  );
  const value = input.trim();
  if (method === "paypal") {
    requireValue(
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
      "Enter your PayPal email address.",
    );
    return {
      destination: value,
      masked: value[0] + "•••@" + value.split("@")[1],
    };
  }
  const mobile = value.replace(/[\s()-]/g, "").replace(/^(?:\+63|63)/, "0");
  requireValue(
    /^09\d{9}$/.test(mobile),
    "Enter an 11-digit Philippine mobile number starting with 09.",
  );
  return { destination: mobile, masked: "•••• " + mobile.slice(-4) };
}
const idFor = (...values) =>
  createHash("sha256").update(JSON.stringify(values)).digest("hex");
export const rewardWithdrawal = onCall(async (req) => {
  const uid = req.auth?.uid,
    a = req.data ?? {},
    admin = req.auth?.token.admin === true;
  if (
    !uid ||
    !req.auth.token.email_verified ||
    (a.type !== "request" && !admin)
  )
    throw new HttpsError(
      "permission-denied",
      "A verified account with the required access is needed.",
    );
  const db = getFirestore(),
    cfg = db.doc("settings/game"),
    policy = db.doc("shop/withdrawals");
  if (a.type === "policy") {
    requireValue(
      typeof a.enabled === "boolean" &&
        typeof a.terms === "string" &&
        a.terms.length <= 2000,
      "Invalid program settings.",
    );
    requireValue(
      !a.enabled || (a.authorized === true && a.terms.trim().length > 0),
      "Confirm independent funding and authorization, and publish the reward terms.",
    );
    await db.runTransaction(async (tx) => {
      const c = await tx.get(cfg);
      requireValue(
        !a.enabled || c.get("budget") > 0,
        "Set a funded promotional budget in Farm settings.",
      );
      tx.set(policy, { enabled: a.enabled, terms: a.terms.trim() });
      tx.create(db.collection("rewardAudit").doc(), {
        type: "policy",
        uid,
        enabled: a.enabled,
        time: Date.now(),
      });
    });
    return {};
  }
  if (a.type === "request" || a.type === "grant") {
    requireValue(
      validAmount(a.amount) &&
        typeof a.key === "string" &&
        /^[a-f0-9-]{36}$/.test(a.key),
      "Invalid amount or request ID.",
    );
    const target = a.type === "grant" ? a.uid : uid;
    requireValue(
      typeof target === "string" &&
        target.length > 0 &&
        target.length <= 128 &&
        !target.includes("/"),
      "Invalid farmer ID.",
    );
    const wallet = db.collection("rewardWallets").doc(target),
      id = idFor(a.type, uid, a.key),
      audit = db.collection("rewardAudit").doc(id);
    return db.runTransaction(async (tx) => {
      const [seen, bal, program, settings, farm] = await tx.getAll(
        audit,
        wallet,
        policy,
        cfg,
        db.collection("farms").doc(target),
      );
      if (seen.exists) return { id };
      requireValue(
        program.get("enabled") === true && farm.exists,
        "Promotional withdrawals are unavailable for this farm.",
      );
      const available = bal.data()?.available ?? 0,
        held = bal.data()?.held ?? 0;
      if (a.type === "grant") {
        const used = settings.data()?.allocated ?? 0;
        requireValue(
          used + a.amount <= (settings.data()?.budget ?? 0),
          "The unallocated promotional budget is too small.",
        );
        tx.update(cfg, { allocated: used + a.amount });
        tx.set(
          wallet,
          { available: available + a.amount, held },
          { merge: true },
        );
      } else {
        const { destination, masked } = accountFor(a.method, a.destination);
        requireValue(
          available >= a.amount,
          "Insufficient available promotional rewards.",
        );
        const row = {
          uid,
          method: a.method,
          masked,
          amount: a.amount,
          status: "pending",
          created: Date.now(),
        };
        tx.set(
          wallet,
          { available: available - a.amount, held: held + a.amount },
          { merge: true },
        );
        tx.create(db.collection("payoutRequests").doc(id), {
          ...row,
          destination,
        });
        tx.create(wallet.collection("withdrawals").doc(id), row);
      }
      tx.create(audit, {
        type: a.type,
        uid,
        target,
        amount: a.amount,
        time: Date.now(),
      });
      return { id };
    });
  }
  requireValue(
    ["claim", "paid", "reject"].includes(a.type) &&
      typeof a.id === "string" &&
      /^[0-9a-f]{64}$/.test(a.id),
    "Invalid withdrawal action.",
  );
  return db.runTransaction(async (tx) => {
    const ref = db.collection("payoutRequests").doc(a.id),
      doc = await tx.get(ref),
      r = doc.data();
    requireValue(r, "Withdrawal request not found.");
    const wallet = db.collection("rewardWallets").doc(r.uid),
      history = wallet.collection("withdrawals").doc(a.id);
    const status = { claim: "processing", paid: "paid", reject: "rejected" }[
      a.type
    ];
    if (r.status === status && r.operator === uid) return {};
    const update = { status, operator: uid, updated: Date.now() },
      visible = { status, updated: update.updated };
    if (a.type === "claim")
      requireValue(
        r.status === "pending",
        "Another admin has already handled this request.",
      );
    else {
      requireValue(
        r.status === "processing" && r.operator === uid,
        "Claim this request before processing it.",
      );
      const bal = (await tx.get(wallet)).data();
      requireValue(
        bal && bal.held >= r.amount,
        "Reserved balance is unavailable.",
      );
      if (a.type === "paid") {
        const reference =
          typeof a.reference === "string" ? a.reference.trim() : "";
        requireValue(
          reference.length >= 1 && reference.length <= 120,
          "Enter the transfer reference from the provider.",
        );
        const proof = db
          .collection("payoutReferences")
          .doc(idFor(r.method, reference.toLowerCase()));
        requireValue(
          !(await tx.get(proof)).exists,
          "That transfer reference is already recorded.",
        );
        tx.create(proof, { request: a.id });
        update.reference = visible.reference = reference;
      } else {
        requireValue(
          typeof a.reason === "string" &&
            a.reason.trim().length > 0 &&
            a.reason.length <= 300,
          "Enter a rejection reason.",
        );
        update.reason = visible.reason = a.reason.trim();
      }
      tx.update(wallet, {
        held: bal.held - r.amount,
        available: bal.available + (a.type === "reject" ? r.amount : 0),
      });
    }
    tx.update(ref, update);
    tx.update(history, visible);
    tx.create(db.collection("rewardAudit").doc(), {
      type: a.type,
      id: a.id,
      uid,
      time: update.updated,
    });
    return {};
  });
});
