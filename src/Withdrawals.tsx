import { useEffect, useRef, useState } from "react";
import { configured, notify, useGame } from "./state";
import type { PayoutRow, RewardPolicy } from "./cloud";
const methods: Record<string, string> = {
  gcash: "GCash",
  maya: "Maya (PayMaya)",
  paypal: "PayPal",
};
const php = (v: number) =>
  new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(
    v / 100,
  );
function cents(value: string) {
  return /^\d+(\.\d{1,2})?$/.test(value) ? Math.round(Number(value) * 100) : 0;
}
export function Withdrawals({ admin = false }: { admin?: boolean }) {
  const user = useGame((s) => s.user),
    verified = useGame((s) => s.verified);
  const [policy, policySet] = useState<RewardPolicy>({
      enabled: false,
      terms: "",
    }),
    [balance, balanceSet] = useState({ available: 0, held: 0 }),
    [rows, rowsSet] = useState<PayoutRow[]>([]);
  const [method, methodSet] = useState("gcash"),
    [busy, busySet] = useState(false),
    [operator, operatorSet] = useState("");
  const lock = useRef(false),
    retry = useRef({ payload: "", key: "" });
  useEffect(() => {
    let active = true,
      stop = () => {};
    balanceSet({ available: 0, held: 0 });
    rowsSet([]);
    if (configured)
      void import("./cloud")
        .then((c) => {
          if (active) {
            operatorSet(c.currentPayoutOperator() || "");
            stop = c.watchPayouts(policySet, balanceSet, rowsSet, admin);
          }
        })
        .catch((e) => notify(e.message));
    return () => {
      active = false;
      stop();
    };
  }, [user, verified, admin]);
  async function submit(a: Record<string, unknown>, form?: HTMLFormElement) {
    if (lock.current) return;
    lock.current = true;
    busySet(true);
    const payload = JSON.stringify(a);
    if (retry.current.payload !== payload)
      retry.current = { payload, key: crypto.randomUUID() };
    try {
      await (
        await import("./cloud")
      ).payoutAction({ ...a, key: retry.current.key });
      retry.current = { payload: "", key: "" };
      form?.reset();
      notify(
        (
          {
            request: "Withdrawal submitted for review.",
            claim: "Request assigned to you.",
            paid: "Transfer reference recorded.",
            reject: "Reserved rewards returned.",
            grant: "Promotional reward credited.",
            policy: "Program settings saved.",
          } as Record<string, string>
        )[String(a.type)],
      );
    } catch (err) {
      notify((err as Error).message);
    } finally {
      lock.current = false;
      busySet(false);
    }
  }
  if (admin)
    return (
      <div className="payout-panel">
        <h3>Promotional withdrawals</h3>
        <form
          key={JSON.stringify(policy)}
          onSubmit={(e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            void submit({
              type: "policy",
              enabled: d.has("enabled"),
              authorized: d.has("authorized"),
              terms: String(d.get("terms")),
            });
          }}
        >
          <label>
            <input
              type="checkbox"
              name="enabled"
              defaultChecked={policy.enabled}
            />{" "}
            Accept withdrawal requests
          </label>
          <label>
            Published reward terms
            <textarea
              name="terms"
              maxLength={2000}
              defaultValue={policy.terms}
              placeholder="Eligibility, funding source, fees and payout timing"
            />
          </label>
          <label>
            <input type="checkbox" name="authorized" /> This promotion is
            authorized and independently funded.
          </label>
          <button disabled={busy} className="mini">
            Save program settings
          </button>
        </form>
        <h3>Credit a funded reward</h3>
        <p>
          Available funding is limited by the promotional budget in Farm
          settings.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = e.currentTarget,
              d = new FormData(f);
            void submit(
              {
                type: "grant",
                uid: String(d.get("uid")).trim(),
                amount: cents(String(d.get("amount"))),
              },
              f,
            );
          }}
        >
          <label>
            Farmer UID
            <input name="uid" required />
          </label>
          <label>
            Reward amount (PHP)
            <input name="amount" type="number" min=".01" step=".01" required />
          </label>
          <button className="mini" disabled={!policy.enabled || busy}>
            Credit reward
          </button>
        </form>
        <h3>Withdrawal queue</h3>
        {!rows.length && <p>No pending transfers.</p>}
        {rows.map((r) => (
          <article className="payout-record" key={r.id}>
            <strong>
              {php(r.amount)} · {methods[r.method]}
            </strong>
            <small>
              {r.uid} · {r.status}
            </small>
            {r.status === "pending" ? (
              <button
                className="mini"
                disabled={busy}
                onClick={() => submit({ type: "claim", id: r.id })}
              >
                Claim for payment
              </button>
            ) : r.operator !== operator ? (
              <p>Assigned to another administrator.</p>
            ) : (
              <>
                <p>
                  Send {php(r.amount)} to <b>{r.destination}</b> through{" "}
                  {methods[r.method]}. Check the provider’s transfer history
                  before retrying.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submit({
                      type: "paid",
                      id: r.id,
                      reference: new FormData(e.currentTarget).get("reference"),
                    });
                  }}
                >
                  <label>
                    Completed transfer reference
                    <input required maxLength={120} name="reference" />
                  </label>
                  <button className="primary" disabled={busy}>
                    Record paid transfer
                  </button>
                </form>
                <details>
                  <summary>Reject unpaid request</summary>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void submit({
                        type: "reject",
                        id: r.id,
                        reason: new FormData(e.currentTarget).get("reason"),
                      });
                    }}
                  >
                    <label>
                      Reason
                      <input required name="reason" maxLength={300} />
                    </label>
                    <button className="mini" disabled={busy}>
                      Reject and release funds
                    </button>
                  </form>
                </details>
              </>
            )}
          </article>
        ))}
      </div>
    );
  return (
    <div className="payout-panel">
      <div className="wallet">
        <strong>{php(balance.available)}</strong> available rewards
      </div>
      <p>{php(balance.held)} reserved for pending withdrawals.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget,
            d = new FormData(f);
          void submit(
            {
              type: "request",
              method,
              amount: cents(String(d.get("amount"))),
              destination: String(d.get("destination")).trim(),
            },
            f,
          );
        }}
      >
        <fieldset className="wallet-methods">
          <legend>Withdrawal method</legend>
          <div>
            {Object.entries(methods).map(([k, v]) => (
              <label key={k}>
                <input type="radio" name="method" value={k} checked={method === k} onChange={() => methodSet(k)} />
                <img src={"/wallets/" + k + ".svg"} alt="" />
                <span>{v}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label>
          {method === "paypal"
            ? "PayPal email address"
            : methods[method] + " mobile number"}
          <input
            key={method}
            name="destination"
            type={method === "paypal" ? "email" : "tel"}
            placeholder={
              method === "paypal" ? "name@example.com" : "09XXXXXXXXX"
            }
            required
            maxLength={254}
          />
        </label>
        <label>
          Amount (PHP)
          <input
            name="amount"
            type="number"
            min=".01"
            step=".01"
            max={balance.available / 100}
            required
          />
        </label>
        {policy.terms && (
          <details>
            <summary>Promotional reward terms</summary>
            <p>{policy.terms}</p>
          </details>
        )}
        <p>
          {!verified
            ? "Sign in to a verified account to withdraw promotional rewards."
            : !policy.enabled
              ? "Requests are currently closed."
              : balance.available <= 0
                ? "You have no funded promotional rewards available."
                : "An administrator will review your request and send the payout manually."}
        </p>
        <button
          className="primary"
          disabled={
            busy || !verified || !policy.enabled || balance.available <= 0
          }
        >
          Request withdrawal
        </button>
      </form>
      {rows.length > 0 && (
        <>
          <h3>Withdrawal history</h3>
          {rows.map((r) => (
            <article className="payout-record" key={r.id}>
              <strong>
                {php(r.amount)} · {methods[r.method]}
              </strong>
              <small>
                {new Date(r.created).toLocaleDateString()} · {r.masked} ·{" "}
                {r.status}
              </small>
              {r.reference && <p>Transfer reference {r.reference}</p>}
              {r.reason && <p>{r.reason}</p>}
            </article>
          ))}
        </>
      )}
    </div>
  );
}
