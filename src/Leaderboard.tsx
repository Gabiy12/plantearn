import { useState, useEffect } from "react";
import { Trophy, RefreshCw } from "lucide-react";
import { money, useGame } from "./state";
import type { Standings } from "./cloud";
export function Leaderboard() {
  const verified = useGame((s) => s.verified),
    farm = useGame((s) => s.farm);
  const [board, select] = useState("earnings"),
    [version, refresh] = useState(0),
    [result, show] = useState<Standings | null>(null),
    [error, report] = useState("");
  useEffect(() => {
    let active = true;
    show(null);
    report("");
    if (verified)
      void import("./cloud")
        .then((c) => c.standings(board))
        .then((data) => {
          if (active) show(data);
        })
        .catch((e) => {
          if (active) report(e.message);
        });
    return () => {
      active = false;
    };
  }, [board, version, verified]);
  const format = (score: number) => board === "earnings" ? money(score) + " coins" :
    score.toLocaleString() + (board === "harvest" ? " harvests" : " XP");
  return (
    <>
      <div className="segments">
        {[
          ["earnings", "Earnings"],
          ["harvest", "Harvests"],
          ["xp", "Experience"],
        ].map(([key, label]) => (
          <button
            key={key}
            aria-pressed={board === key}
            className={board === key ? "on" : ""}
            onClick={() => select(key)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="standing-summary">
        <Trophy size={27} />
        <div>
          <strong>{verified ? "Your farm" : "Guest farm"}</strong>
          <small>
            {verified && result ? "Rank #" + result.personal.rank + " · " : ""}
            {format(verified && result
              ? result.personal.score
              : board === "earnings" ? farm.lifetimeEarnings ?? 0
              : board === "harvest"
                ? farm.counts.harvest
                : farm.xp
            )}
          </small>
        </div>
      </div>
      {board === "earnings" && <p>Ranked by lifetime virtual coins earned from harvests and missions.</p>}
      {!verified ? (
        <p>
          Verified farms compete in the all-time standings. Your guest progress
          is saved on this device.
        </p>
      ) : (
        <>
          <div className="standing-heading">
            <h3>Top 25 players</h3>
            <button
              className="round"
              aria-label="Refresh leaderboard"
              onClick={() => refresh((v) => v + 1)}
            >
              <RefreshCw size={15} />
            </button>
          </div>
          {error ? (
            <p role="alert">{error}</p>
          ) : !result ? (
            <progress aria-label="Loading leaderboard" />
          ) : (
            <ol className="standings">
              {result.rows.map((r, i) => (
                <li key={i} data-rank={r.rank}>
                  <span>{r.rank<=3 && <Trophy size={15} aria-hidden="true"/>} #{r.rank}</span>
                  <b>{r.name}</b>
                  <strong>{format(r.score)}</strong>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </>
  );
}
