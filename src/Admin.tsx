import { tiers } from "../functions/legends.js";
import "./management.css";
import { useEffect, useState } from "react";
import { useGame, notify, type Item } from "./state";
import { inspect, logs, manage, upload, settings } from "./cloud";
import { Preview } from "./Scene";
import { Withdrawals } from "./Withdrawals";
import { saleTier } from "../functions/game.js";
import { plantStyle, plantStyles, plantIcon } from "./plantArt";
function PesoPricing() {
  const prices = useGame((s) => s.pesoPrices);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const next = Object.fromEntries(
          Object.keys(prices).map((k) => {
            const value = data.get(k);
            return [k, value === "" ? null : Math.round(Number(value) * 100)];
          }),
        );
        try {
          await manage({ type: "pesoPrices", prices: next });
          notify("Peso prices saved");
        } catch (err) {
          notify((err as Error).message);
        }
      }}
    >
      <p>
        Set the price per item in Philippine pesos. Leave a higher rarity blank
        to keep its checkout closed.
      </p>
      {Object.entries(prices).map(([k, n]) => (
        <label key={k}>
          {k} (₱)
          <input
            key={String(n)}
            name={k}
            type="number"
            min="1"
            max="100000"
            step="0.01"
            required={k === "Plot" || k === "Common"}
            defaultValue={n == null ? "" : n / 100}
          />
        </label>
      ))}
      <button className="primary">Save peso prices</button>
    </form>
  );
}
const initial: Item = {
  name: "",
  kind: "plant",
  price: 100,
  reward: 50,
  duration: 60,
  water: 1,
  rarity: "Rare",
  color: "#77a44c",
  available: true,
  stages: [0, 0.15, 0.5, 1],
  models: ["", "", "", ""],
};
export default function Admin() {
  const items = useGame((s) => s.items),
    [tab, T] = useState("Catalog"),
    [id, I] = useState(""),
    [item, P] = useState(initial),
    [users, U] = useState(""),
    [all, A] = useState(false),
    [qty, Q] = useState(1),
    [starter, S] = useState(6),
    [max, M] = useState(18),
    [budget, B] = useState(0),
    [event, E] = useState(""),
    [end, D] = useState(""),
    [output, O] = useState(""),
    [busy, H] = useState(false);
  const coinsPerPeso = useGame(s => s.coinsPerPeso);
  const [cursor, K] = useState<any>(null),
    [stage, G] = useState(3);
  useEffect(() => {
    if (tab === "Farm settings")
      void settings()
        .then((cfg) => {
          if (cfg) {
            S(cfg.starterPlots);
            M(cfg.maxPlots);
            B(cfg.budget);
          }
        })
        .catch((e) => notify(e.message));
    K(null);
  }, [tab]);
  const [editing, edit] = useState(false);
  const [creating, create] = useState(false);
  const [search, searchFor] = useState("");
  const [category, filter] = useState("all");
  const [rarity, chooseRarity] = useState("all");
  const seed = id.startsWith("seed-");
  const sections = ["Catalog","Distribute items","Farm settings","Seasonal event","PLANTCOINS conversion","Peso prices","Withdrawals","Adjust gameplay points","Inspect farm","Activity log"];
  const visible = Object.entries(items).filter(([key, v]) =>
    (category === "all" || category === v.kind) &&
    (rarity === "all" || rarity === v.rarity) &&
    (key+" "+v.name).toLowerCase().includes(search.trim().toLowerCase()));
  function loadItem(key:string) {
    I(key || "seed-");
    create(!key);
    P(key ? {...initial,...items[key]} : {...initial, rarity:"Common", price:3000, reward:3800,duration:172800,water:4});
    edit(true);
    O("");
  }
  const update = (k: string, v: any) => P({ ...item, [k]: v });
  const run = async (fn: () => Promise<any>) => {
    if (busy) return;
    H(true);
    try {
      const out = await fn();
      O(JSON.stringify(out, null, 2));
      notify("Management action complete");
    } catch (e) {
      notify((e as Error).message);
    } finally {
      H(false);
    }
  };
  return (
    <div className="admin">
      <nav className="management-nav" aria-label="Management">
        {sections.map(section => <button key={section} disabled={busy} aria-pressed={tab===section}
          onClick={()=>{T(section);edit(false);I("");O("");}}>{section}</button>)}
      </nav>
      <div className="management-content">
      {output && <pre role="status">{output}</pre>}
      <fieldset disabled={busy}>
        {tab === "PLANTCOINS conversion" ? (
          <form onSubmit={e => {
            e.preventDefault();
            const rate = Number(new FormData(e.currentTarget).get("rate"));
            void run(() => manage({ type: "conversion", coinsPerPeso: rate }));
          }}>
            <p>Current rate · {coinsPerPeso.toLocaleString("en-US")} PLANTCOINS = ₱1.00</p>
            <label>PLANTCOINS per peso
              <input key={coinsPerPeso} name="rate" type="number" required
                min="1" max="1000000" step="1" defaultValue={coinsPerPeso}/>
            </label>
            <p>This updates the peso estimate in every Wallet. Withdrawals use separately funded rewards.</p>
            <button className="primary">Save conversion rate</button>
          </form>
        ) : tab === "Adjust gameplay points" ? (
          <form onSubmit={async e=>{
            e.preventDefault(); const form=e.currentTarget, data=new FormData(form);
            try { await manage({type:"adjustPoints",uid:data.get("uid"),amount:Math.round(Number(data.get("amount"))*100),reason:data.get("reason"),key:form.dataset.key??(form.dataset.key=crypto.randomUUID())}); form.reset(); delete form.dataset.key; notify("Gameplay points updated"); }
            catch(error){notify((error as Error).message);}
          }}>
            <label>Player UID<input required name="uid"/></label>
            <label>Adjustment in PTS<input required type="number" step=".01" name="amount"/></label>
            <label>Reason<input required name="reason" maxLength={160}/></label>
            <button className="primary">Apply adjustment</button>
          </form>
        ) : tab === "Withdrawals" ? (
          <Withdrawals admin />
        ) : tab === "Catalog" ? (
          !editing ? <>
            <div className="catalog-head"><h2>Catalog ({visible.length})</h2>
              <button className="primary" onClick={()=>loadItem("")}>+ Add plant or item</button>
            </div>
            <div className="catalog-tools">
              <input type="search" placeholder="Search name or ID" aria-label="Search catalog" value={search} onChange={e=>searchFor(e.target.value)}/>
              <select aria-label="Filter type" value={category} onChange={e=>filter(e.target.value)}>
                <option value="all">All types</option>
                {["plant","decor","theme","upgrade"].map(v=><option key={v}>{v}</option>)}
              </select>
              <select aria-label="Filter rarity" value={rarity} onChange={e=>chooseRarity(e.target.value)}>
                <option value="all">All rarities</option>
                {Array.from(new Set(Object.values(items).map(v=>v.rarity))).map(v=><option key={v}>{v}</option>)}
              </select>
            </div>
            <div className="catalog-grid">
              {visible.map(([key,v])=><button key={key} onClick={()=>loadItem(key)}>
                <img src={v.kind==="plant"?plantIcon(key,v):v.image||"/leaf.svg"} alt=""/>
                <strong>{v.name}</strong><small>{v.rarity} · {key.startsWith("seed-")?"Chest":v.kind}</small>
                <small>{v.available && (!v.until || v.until>Date.now())?"Published":"Hidden"} · Edit</small>
              </button>)}
            </div>
            {!visible.length && <p>No matching items.</p>}
          </> : <>
            <button className="mini" onClick={()=>{edit(false);O("");}}>← Catalog</button>
            <h3>{creating?"New catalog item":item.name}</h3>
            <label>Catalog ID
              <input disabled={!creating} value={id} onChange={e=>I(e.target.value.toLowerCase())}/>
            </label>
            {creating && <small>Use lowercase letters, numbers and hyphens. Start a chest plant ID with seed-.</small>}
            <label>
              Name
              <input
                value={item.name}
                onChange={(e) => update("name", e.target.value)}
              />
            </label>
            <label>
              Kind
              <select
                disabled={!creating} value={item.kind}
                onChange={e=>{update("kind",e.target.value); I(e.target.value==="plant"?"seed-":"");}}
              >
                {["plant", "decor", "upgrade", "theme"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              Rarity
              {seed ? <select value={item.rarity} onChange={e=>{
                const rarity=e.target.value as keyof typeof tiers;
                const [price,reward,days]=tiers[rarity];
                P({...item,rarity,price:Number(price),reward:Number(reward),duration:Number(days)*86400,water:Number(days)*2});
              }}>{Object.keys(tiers).map(v=><option key={v}>{v}</option>)}</select>
              : <input value={item.rarity} onChange={e=>update("rarity",e.target.value)}/>}
            </label>
            {item.kind === "plant" && (
              <label>
                Plant artwork
                <select
                  value={plantStyle(id, item)}
                  onChange={(e) => update("artStyle", e.target.value)}
                >
                  {plantStyles.map((style) => (
                    <option key={style} value={style}>
                      {items[style]?.name || style}
                    </option>
                  ))}
                </select>
                <img
                  className="admin-crop-icon"
                  src={plantIcon(id, item)}
                  alt="Inventory icon preview"
                />
              </label>
            )}
            {!seed && saleTier(id, item) && (
              <button
                type="button"
                className="mini"
                onClick={() => T("Peso prices")}
              >
                Edit {saleTier(id, item)} peso price
              </button>
            )}
            {(["price", "reward", "duration", "water"] as const).map((k, i) =>
              (k === "price" && saleTier(id, item)) || (k !== "price" && item.kind !== "plant") || (seed && k==="water") ? null : (
                <label key={k}>
                  {
                    [
                      "Price in coin cents",
                      "Harvest in coin cents",
                      "Cycle in seconds",
                      "Water per cycle",
                    ][i]
                  }
                  <input
                    type="number"
                    value={item[k] ?? 0}
                    onChange={(e) => update(k, Number(e.target.value))}
                  />
                </label>
              ),
            )}
            <label>
              Stage thresholds (fractions)
              <input
                key={id}
                defaultValue={(item.stages || initial.stages!).join(",")}
                onBlur={(e) =>
                  update("stages", e.target.value.split(",").map(Number))
                }
              />
            </label>
            <label>
              Availability ends
              <input
                type="datetime-local"
                value={item.until ? new Date(item.until - new Date(item.until).getTimezoneOffset()*60000).toISOString().slice(0,16) : ""}
                onChange={(e) =>
                  update(
                    "until",
                    e.target.value ? new Date(e.target.value).valueOf() : 0,
                  )
                }
              />
            </label>
            <label>
              Published{" "}
              <input
                type="checkbox"
                checked={item.available}
                onChange={(e) => update("available", e.target.checked)}
              />
            </label>
            {["Image", "Seed GLB", "Sprout GLB", "Young GLB", "Mature GLB"].map(
              (l, i) => (
                <label key={l}>
                  {l}
                  <input
                    type="file"
                    accept={i ? ".glb" : "image/png,image/jpeg,image/webp"}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f)
                        void run(async () => {
                          const url = await upload(f);
                          if (!i) update("image", url);
                          else {
                            const models = [
                              ...(item.models || initial.models!),
                            ];
                            models[i - 1] = url;
                            update("models", models);
                          }
                          return "Uploaded";
                        });
                    }}
                  />
                </label>
              ),
            )}
            <label>
              Preview stage
              <select value={stage} onChange={(e) => G(+e.target.value)}>
                {["Seed", "Sprout", "Young plant", "Mature plant"].map(
                  (s, i) => (
                    <option key={s} value={i}>
                      {s}
                    </option>
                  ),
                )}
              </select>
            </label>
            <div className="preview-block">
              <Preview id={id} item={item} stage={stage} />
            </div>
            <button
              className="primary"
              disabled={!item.name.trim() || id==="seed-" || !/^[a-z0-9_-]{1,50}$/.test(id)}
              onClick={() => run(async () => {
                await manage({type:"publish", id, create:creating, item:seed?{...item,water:Math.ceil((item.duration??0)/43200)}:item});
                edit(false);searchFor("");filter("all");chooseRarity("all");
                return item.name+" saved";
              })}
            >
              Save item
            </button>
          </>
        ) : tab === "Distribute items" ? (
          <>
            <label>
              Item
              <select value={id} onChange={(e) => I(e.target.value)}>
                <option value="">Select an item</option>
                {Object.entries(items)
                  .filter(
                    ([k, v]) =>
                      k !== "starter" &&
                      ["plant", "theme", "decor"].includes(v.kind),
                  )
                  .map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Quantity
              <input
                type="number"
                value={qty}
                onChange={(e) => Q(+e.target.value)}
              />
            </label>
            <label>
              All eligible farms{" "}
              <input
                type="checkbox"
                checked={all}
                onChange={(e) => A(e.target.checked)}
              />
            </label>
            {!all && (
              <label>
                User IDs, comma-separated
                <textarea value={users} onChange={(e) => U(e.target.value)} />
              </label>
            )}
            <button
              className="primary"
              onClick={() =>
                run(async () => {
                  let cursor = null;
                  const batch = crypto.randomUUID();
                  do {
                    const r = await manage({
                      type: "grant",
                      batch,
                      id,
                      qty,
                      all,
                      users: users.split(",").map((v) => v.trim()),
                      cursor,
                    });
                    cursor = r.cursor;
                  } while (cursor);
                  return "Distribution complete";
                })
              }
            >
              Distribute
            </button>
          </>
        ) : tab === "Peso prices" ? (
          <PesoPricing />
        ) : tab === "Farm settings" ? (
          <>
            {[
              ["Starter plots", starter, S],
              ["Maximum plots", max, M],
              ["Promotional budget in cents", budget, B],
            ].map(([k, v, fn]) => (
              <label key={String(k)}>
                {String(k)}
                <input
                  type="number"
                  value={Number(v)}
                  onChange={(e) => (fn as any)(+e.target.value)}
                />
              </label>
            ))}
            <p>Manage funded promotional rewards in Withdrawals.</p>
            <button
              className="primary"
              onClick={() =>
                run(() =>
                  manage({
                    type: "settings",
                    starterPlots: starter,
                    maxPlots: max,
                    budget,
                  }),
                )
              }
            >
              Save settings
            </button>
          </>
        ) : tab === "Seasonal event" ? (
          <>
            <label>
              Event name
              <input value={event} onChange={(e) => E(e.target.value)} />
            </label>
            <label>
              Ends
              <input
                type="datetime-local"
                value={end}
                onChange={(e) => D(e.target.value)}
              />
            </label>
            <button
              className="primary"
              onClick={() =>
                run(() =>
                  manage({
                    type: "event",
                    name: event,
                    until: new Date(end).valueOf(),
                  }),
                )
              }
            >
              Publish event
            </button>
          </>
        ) : tab === "Inspect farm" ? (
          <>
            <label>
              User ID
              <input value={users} onChange={(e) => U(e.target.value)} />
            </label>
            <button
              className="primary"
              onClick={() => run(() => inspect(users))}
            >
              Inspect layout
            </button>
          </>
        ) : (
          <button
            className="primary"
            onClick={() =>
              run(async () => {
                const page = await logs(cursor);
                K(page.next);
                return page.rows;
              })
            }
          >
            {cursor ? "Next 100 entries" : "Load activity"}
          </button>
        )}
      </fieldset>
      </div>
    </div>
  );
}
