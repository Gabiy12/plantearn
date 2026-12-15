import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { AnimatePresence, motion } from "framer-motion";
import {
  Warehouse as Barn,
  Store,
  Backpack,
  ClipboardList,
  Wallet,
  Settings,
  Bell,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  History,
  ChevronUp,
  Sun,
  Droplet,
  MousePointer2,
  Sprout,
  Wheat,
  Plus,
  Minus,
  Focus,
  Leaf,
  X,
  Check,
  CircleAlert,
  Info,
  Volume2,
  VolumeX,
  BookOpen,
  Shovel,
  House,
  RotateCcw,
  CircleHelp,
} from "lucide-react";
import { Howl } from "howler";
import { plantIcon } from "./plantArt";
import { Trophy } from "lucide-react";
import { Leaderboard } from "./Leaderboard";
import { Withdrawals } from "./Withdrawals";
import { FarmProgression } from "./FarmProgression";
import { coinPacks } from "../functions/purchases.js";
import { bonus, day } from "../functions/legends.js";
import { useGame, set, get, notify, money, action, configured } from "./state";
import {
  missions,
  progress,
  saleTier,
  freeDesigns,
} from "../functions/game.js";
import { designImage } from "./designs";
import "./style.css";
import "./game-hud.css";
const Scene = lazy(() => import("./Viewport")),
  Preview = lazy(() => import("./Scene").then((m) => ({ default: m.Preview }))),
  Admin = lazy(() => import("./Admin"));
const nav = [
  { label: "Farm", icon: Barn },
  { label: "Plant Store", icon: Store },
  { label: "Inventory", icon: Backpack },
  { label: "Missions", icon: ClipboardList },
  { label: "Leaderboard", icon: Trophy },
  { label: "Wallet", icon: Wallet },
];
function Water({ size = 20 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 10h10l1 10H6zM8 10V8a4 4 0 0 1 8 0v2M7 13 3 7 1 8l5 10M18 10c5-3 7 3 0 5" />
    </svg>
  );
}
function Coin({ small = false }: { small?: boolean }) {
  return <span className={"coin " + (small ? "small" : "")}>✦</span>;
}
function Avatar() {
  return (
    <svg className="avatar" viewBox="0 0 44 44" aria-label="Farmer avatar">
      <rect width="44" height="44" rx="22" fill="#e5dfc2" />
      <path d="M4 44q2-13 18-13t18 13" fill="#688660" />
      <path d="M14 29v-9h18v9q-2 8-9 8t-9-8" fill="#dca777" />
      <path d="M12 20q0-14 10-14 12 0 12 14" fill="#c59952" />
      <path d="M12 16q10 3 21 0v3H12" fill="#9c653c" />
      <ellipse cx="22" cy="20" rx="17" ry="3.8" fill="#dfb76c" />
      <path d="M14 22v6l-3-5m20-1v6l3-6" fill="#755636" />
      <g fill="#4e4c39">
        <circle cx="18.5" cy="26" r="1" />
        <circle cx="26.5" cy="26" r="1" />
      </g>
      <path d="M20 31q3 2 6-.5" fill="none" stroke="#976d4b" />
      <path d="M15 35v9m15-9v9" stroke="#b9bd89" strokeWidth="4" />
    </svg>
  );
}
function open(panel: string) {
  set({ panel, menu: false });
}
function Header() {
  const f = useGame((s) => s.farm),
    u = useGame((s) => s.user);
  const lvl = 1 + Math.floor(f.xp / 100);
  return (
    <header>
      <div className="brand">
        <span className="brand-icon">
          <Sprout size={27} />
        </span>
        Plant<span>Earn</span>
      </div>
      <span className="header-line" />
      <span className="world-name">Farmstead</span>
      <div className="header-right">
        <button className="player" onClick={() => open("Settings")}>
          <Avatar />
          <span>
            <b>{u ? u.split("@")[0] : "Guest Farmer"}</b>
            <small>
              Level {lvl}{" "}
              <i>
                <em style={{ width: (f.xp % 100) + "%" }} />
              </i>
            </small>
          </span>
        </button>
        <button className="balance" onClick={() => open("Wallet")}>
          <Coin />
          {money(f.coins)}
          <span className="bal-plus">+</span>
        </button>
        <span className="header-line" />
        <button
          className="round notification"
          aria-label="Notifications"
          onClick={() => open("Notifications")}
        >
          <Bell size={19} />
        </button>
        <button
          className="round"
          aria-label="Settings"
          onClick={() => open("Settings")}
        >
          <Settings size={19} />
        </button>
      </div>
    </header>
  );
}
const tools = [
  { id: "select", name: "Select", icon: MousePointer2 },
  { id: "plant", name: "Plant", icon: Shovel },
  { id: "water", name: "Water", icon: Water },
  { id: "harvest", name: "Harvest", icon: Wheat },
];
function MissionRows({ full = false }: { full?: boolean }) {
  const f = useGame((s) => s.farm);
  return (
    <div className="mission-rows">
      {missions.map((m, i) => {
        const Icon = [Sprout, Water, Wheat][i],
          done = f.counts[m.key] >= m.target;
        return (
          <div className="mission-row" key={m.key}>
            <span className={"mission-icon mi" + i}>
              <Icon size={17} />
            </span>
            <div>
              <b>{m.title}</b>
              <div className="track">
                <i
                  style={{
                    width:
                      Math.min(100, (f.counts[m.key] / m.target) * 100) + "%",
                  }}
                />
              </div>
            </div>
            <small>
              {Math.min(m.target, f.counts[m.key])}/{m.target}
            </small>
            {full && (
              <button
                className="mini"
                disabled={!done || f.claimed.includes(m.key)}
                onClick={() => action({ type: "claim", id: m.key })}
              >
                {f.claimed.includes(m.key)
                  ? "Claimed"
                  : done
                    ? "Claim"
                    : "+" + money(m.bonus) + " coins"}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
function GameHud() {
  const guest = useGame(s => !s.user);
  const [journal, J] = useState(window.innerWidth > 800),
    f = useGame((s) => s.farm),
    tool = useGame((s) => s.tool),
    sel = useGame((s) => s.selected),
    items = useGame((s) => s.items),
    now = useGame((s) => s.now),
    fx = useGame((s) => s.fx);
  const p = sel !== null ? f.plots[sel] : null,
    percentage = p ? progress(p, now) : 0;
  const capacity = f.capacity ?? 10;
  const available = guest && f.waterDay !== day(now) ? capacity : f.dailyWater ?? capacity;
  const reserve = f.emergencyWater ?? 0;
  const camera = (detail: string) =>
    window.dispatchEvent(new CustomEvent("farm-camera", { detail }));
  return (
    <>
      <div className="farm-title">
        <div className="eyebrow">
          <span className="live-dot" /> {f.plots.length} FARM PLOTS
          <span className="water-count" role="status"
            aria-label={`Available water: ${available} of ${capacity} daily, ${reserve} emergency`}
            title="Daily water resets at midnight in Manila. Extra water is your emergency reserve.">
            <Droplet size={14} fill="currentColor" aria-hidden="true"/>
            Water {available}/{capacity}{reserve > 0 && ` +${reserve}`}
          </span>
        </div>
        <h1>Willow Creek Farm</h1>
        <div className="weather">
          <Sun size={15} /> Sunny <span>·</span>
          <Leaf size={13} /> {items[f.theme]?.name || "Spring Meadow"}
        </div>
      </div>
      <section className={"journal " + (!journal ? "folded" : "")}>
        <button className="journal-head" onClick={() => J(!journal)}>
          <span className="journal-symbol">
            <ClipboardList size={17} />
          </span>
          <strong>Farm missions</strong>
          {journal ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
        </button>
        {journal && (
          <>
            <MissionRows />
            <button className="journal-foot" onClick={() => open("Missions")}>
              View missions <ChevronRight size={13} />
            </button>
          </>
        )}
      </section>
      <div className="view-tools">
        <button
          title="Zoom in"
          aria-label="Zoom in"
          onClick={() => camera("in")}
        >
          <Plus />
        </button>
        <button
          title="Zoom out"
          aria-label="Zoom out"
          onClick={() => camera("out")}
        >
          <Minus />
        </button>
        <button
          title="Reset camera"
          aria-label="Reset camera"
          onClick={() => camera("reset")}
        >
          <Focus />
        </button>
      </div>
      <div className="toolbox">
        <div className="tool-label">
          <Shovel size={13} /> FARM TOOLS
        </div>
        <div className="toolrow">
          {tools.map(({ id, name, icon: Icon }, i) => (
            <button
              key={id}
              title={name + " (" + (i + 1) + ")"}
              className={tool === id ? "active" : ""}
              onClick={() => {
                set({ tool: id });
                if (id === "plant" && !f.inventory[get().seed])
                  open("Inventory");
              }}
            >
              <Icon size={20} />
              <span>{name}</span>
            </button>
          ))}
        </div>
      </div>
      <button
        className="help-fab"
        title="Farm guide"
        aria-label="Farm guide"
        onClick={() => open("Farm guide")}
      >
        <CircleHelp size={18} />
      </button>
      {sel !== null && p && (
        <div className="plant-info">
          <button
            className="close-mini"
            onClick={() => set({ selected: null })}
          >
            <X size={15} />
          </button>
          <small>PLOT {sel + 1}</small>
          <h3 className="crop-heading">
            <img src={plantIcon(p.id, items[p.id])} alt="" />
            {items[p.id]?.name}
          </h3>
          <div className="track">
            <i style={{ width: percentage * 100 + "%" }} />
          </div>
          <p>
            {Math.floor(percentage * 100)}% grown ·{" "}
            {Math.max(0, Math.ceil((1 - percentage) * p.duration))}s left
          </p>
          <p>
            Water {p.water}/{p.needs} · {money(p.reward)} coins
          </p>
          <div className="buttons">
            {p.legends && <button className="mini" disabled={p.fertilized || !f.inventory["fert-"+p.rarity]} onClick={()=>action({type:"fertilize",index:sel})}>Fertilize</button>}
            <button
              className="mini"
              disabled={p.legends ? (p.until??0)>now || percentage>=1 : p.water >= p.needs}
              onClick={() => action({ type: "water", index: sel })}
            >
              Water
            </button>
            <button
              className="primary"
              disabled={percentage < 1 || (!p.legends && p.water < p.needs)}
              onClick={() => action({ type: "harvest", index: sel })}
            >
              Harvest
            </button>
          </div>
          {p.legends && <p>{p.rarity} · {percentage===1?"Ready to harvest":(p.until??0)>now?"Hydrated until "+new Date(p.until!).toLocaleTimeString():"Needs water"} · Estimated {money(p.reward+bonus(p.reward,f.barnLevel??1))} PTS including barn bonus</p>}
        </div>
      )}
      {fx && now - fx.time < 1600 && (
        <div key={fx.time} className={"fx " + fx.type}>
          {fx.type === "water" ? (
            "💧"
          ) : fx.type === "harvest" ? (
            <>
              <Coin /> +{money(fx.amount ?? 0)} PTS
            </>
          ) : (
            <Sprout />
          )}
        </div>
      )}
    </>
  );
}
function storeImage(id: string, item: import("./state").Item) {
  if (item.kind === "plant") return plantIcon(id, item);
  return item.image || (freeDesigns.includes(id) ? designImage(id) : undefined);
}
function Market({ inventory = false }: { inventory?: boolean }) {
  const prices = useGame((s) => s.pesoPrices),
    [opening, setOpening] = useState(false);
  const tier = (id: string): string => saleTier(id, items[id]) || "";
  const peso = (amount: number) =>
    "₱" + (amount / 100).toLocaleString("en-PH", { maximumFractionDigits: 2 });
  const items = useGame((s) => s.items),
    f = useGame((s) => s.farm),
    [chosen, C] = useState(""),
    [rotatingId, setRotatingId] = useState(""),
    [filter, F] = useState("All");
  const list = Object.entries(items)
    .filter(([id, v]) =>
      inventory
        ? f.inventory[id] > 0
        : v.available && !(f.economyVersion===2 && v.kind==="plant") && !id.startsWith("seed-") && id !== "plots" && (!v.until || v.until > Date.now()),
    )
    .filter(
      ([, v]) =>
        filter === "All" ||
        (filter === "Designs"
          ? v.kind === "theme"
          : filter === "Plants"
            ? v.kind === "plant"
            : v.kind !== "plant" && v.kind !== "theme"),
    );
  const entry = list.find(([id]) => id === chosen) || list[0];
  const design = !!entry && freeDesigns.includes(entry[0]),
    paid = !!entry && !inventory && !!tier(entry[0]);
  const amount = entry ? prices[tier(entry[0])] : null;
  const previewImage = entry && storeImage(entry[0], entry[1]);
  return (
    <>
      <button className="setting-row" onClick={() => open("Chests and barn")}>Mystery chests, collection and barn <ChevronRight size={15}/></button>
      <div className="segments">
        {["All", "Plants", "Farm items", "Designs"].map((s) => (
          <button
            key={s}
            className={filter === s ? "on" : ""}
            onClick={() => F(s)}
          >
            {s}
          </button>
        ))}
      </div>
      {entry && design ? (
        <img
          className="design-preview"
          src={previewImage}
          alt={entry[1].name + " farm preview"}
        />
      ) : (
        entry && (
          <div className="preview-block">
            {previewImage && rotatingId !== entry[0] ? (
              <>
                <img
                  className="item-preview"
                  src={previewImage}
                  alt={entry[1].name}
                />
                <button
                  className="item-view"
                  onClick={() => setRotatingId(entry[0])}
                >
                  View 3D model
                </button>
              </>
            ) : (
              <>
                <Suspense fallback={<progress />}>
                  <Preview id={entry[0]} item={entry[1]} />
                </Suspense>
                <span>
                  <RotateCcw size={12} /> Drag to rotate
                </span>
              </>
            )}
          </div>
        )
      )}
      <div className="stock">
        {list.map(([id, v]) => (
          <button
            className={entry?.[0] === id ? "chosen" : ""}
            key={id}
            onClick={() => {
              C(id);
              setRotatingId("");
            }}
          >
            <span className="itemdot" style={{ color: v.color }}>
              {storeImage(id, v) ? (
                <img src={storeImage(id, v)} alt="" />
              ) : (
                <House />
              )}
            </span>
            <span>
              <b>{v.name}</b>
              <small>{tier(id) || v.rarity}</small>
            </span>
            <strong>
              {freeDesigns.includes(id)
                ? f.theme === id
                  ? "Applied"
                  : "Free"
                : !inventory && tier(id)
                  ? prices[tier(id)] == null
                    ? "Coming soon"
                    : peso(prices[tier(id)]!)
                  : inventory
                    ? "×" + f.inventory[id]
                    : id === "starter"
                      ? "Starter gift"
                      : money(v.price) + " ◈"}
            </strong>
          </button>
        ))}
      </div>
      {!entry ? (
        <p>Your inventory has no items in this category.</p>
      ) : (
        <button
          className="primary wide"
          disabled={
            opening ||
            (design && f.theme === entry[0]) ||
            (paid && amount == null) ||
            (!inventory && entry[0] === "starter")
          }
          onClick={async () => {
            const [id, v] = entry;
            if (design) {
              if (await action({ type: "theme", id })) open("Farm");
              return;
            }
            if (paid && amount != null) {
              if (!configured) {
                notify("Peso checkout is unavailable on this local farm.");
                return;
              }
              if (!get().verified) {
                open("Settings");
                notify("Sign in to a verified farm to purchase.");
                return;
              }
              setOpening(true);
              try {
                await (await import("./cloud")).startCheckout(id, amount);
              } catch (e) {
                notify((e as Error).message);
              } finally {
                setOpening(false);
              }
              return;
            }
            if (!inventory) {
              await action({ type: "buy", id });
              return;
            }
            if (v.kind === "theme") {
              await action({ type: "theme", id });
              return;
            }
            set({
              seed: id,
              tool: v.kind === "plant" ? "plant" : "place",
              panel: "Farm",
            });
            notify(
              v.kind === "plant"
                ? "Choose an empty plot."
                : "Tap the ground to place your decoration.",
            );
          }}
        >
          {design
            ? f.theme === entry[0]
              ? "Current farm design"
              : "Apply free design"
            : paid
              ? amount == null
                ? "Price coming soon"
                : opening
                  ? "Opening checkout…"
                  : "Buy for " + peso(amount)
              : inventory
                ? "Use " + entry[1].name
                : entry[0] === "starter"
                  ? "Included with your starter farm"
                  : "Buy " +
                    entry[1].name +
                    " · " +
                    money(entry[1].price) +
                    " coins"}
        </button>
      )}
    </>
  );
}
function SettingsPanel() {
  const s = useGame(),
    [reg, R] = useState(false),
    [email, E] = useState(""),
    [pass, P] = useState("");
  return (
    <>
      <label className="field">
        Graphics quality
        <select
          value={s.quality}
          onChange={(e) => {
            localStorage.setItem("pe-quality", e.target.value);
            set({ quality: e.target.value });
          }}
        >
          {["Auto", "Low", "Medium", "High", "2D"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <button
        className="setting-row"
        onClick={() => {
          set({ sound: !s.sound });
          localStorage.setItem("pe-sound", s.sound ? "off" : "on");
        }}
      >
        {s.sound ? <Volume2 /> : <VolumeX />} Game audio{" "}
        <b>{s.sound ? "On" : "Off"}</b>
      </button>
      <h3>Farmer account</h3>
      {configured ? (
        s.user ? (
          <>
            <p>
              {s.user} ·{" "}
              {s.verified ? "Verified" : "Email verification pending"}
            </p>
            <button
              className="mini"
              onClick={async () => {
                await (await import("./cloud")).logout();
              }}
            >
              Sign out
            </button>
          </>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await (await import("./cloud")).login(email, pass, reg);
                notify(
                  reg ? "Check your email to verify your farm." : "Signed in",
                );
              } catch (e) {
                notify((e as Error).message);
              }
            }}
          >
            <input
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => E(e.target.value)}
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Password"
              value={pass}
              onChange={(e) => P(e.target.value)}
            />
            <button className="primary">
              {reg ? "Create account" : "Sign in"}
            </button>
            <button type="button" className="textbtn" onClick={() => R(!reg)}>
              {reg ? "Use existing account" : "Create account"}
            </button>
          </form>
        )
      ) : (
        <p>Your guest farm is saved on this device.</p>
      )}
      <button className="setting-row" onClick={() => open("Farm guide")}>
        <BookOpen /> Farm guide <ChevronRight />
      </button>
      {s.admin && (
        <button className="setting-row" onClick={() => open("Game management")}>
          <Settings /> Game management
        </button>
      )}
    </>
  );
}
const pesoEquivalent = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  maximumFractionDigits: 4,
});

function BuyCoins() {
  const rate = useGame(s => s.coinsPerPeso);
  const verified = useGame(s => s.verified);
  const [pesos, choose] = useState(coinPacks[0]);
  const [pending, wait] = useState(false);
  async function checkout() {
    if (!verified) {
      open("Settings");
      notify("Sign in with a verified account to buy PLANTCOINS.");
      return;
    }
    wait(true);
    try {
      await (await import("./cloud")).startCheckout("plantcoins", pesos * 100, rate);
    } catch (error) {
      notify((error as Error).message, "error");
    } finally {
      wait(false);
    }
  }
  return <>
    <p>{rate.toLocaleString("en-US")} PLANTCOINS per peso</p>
    <div className="coin-packs">
      {coinPacks.map(value => <button key={value} disabled={pending}
        aria-pressed={value === pesos} onClick={()=>choose(value)}>
        <Coin/><strong>{(value*rate).toLocaleString("en-US")}</strong>
        <small>PLANTCOINS</small><b>₱{value}</b>
      </button>)}
    </div>
    <p>For in-game purchases only. Your Wallet updates after PayMongo confirms payment.</p>
    <button className="primary wide" disabled={pending} onClick={checkout}>
      {pending ? "Opening checkout…" : verified ? "Pay ₱"+pesos+" with GCash" : "Sign in to buy"}
    </button>
    <button className="setting-row" disabled={pending} onClick={()=>open("Wallet")}><ChevronLeft size={16}/> Back to Wallet</button>
  </>;
}

function GameAlert() {
  const text = useGame(s => s.toast);
  const tone = useGame(s => s.tone);
  const Icon = tone === "success" ? Check : tone === "error" ? CircleAlert : Info;
  return <AnimatePresence>
    {text && <motion.div key={text} className={"toast game-alert "+tone}
      role={tone==="error"?"alert":"status"}
      initial={{opacity:0,y:12,x:"-50%"}} animate={{opacity:1,y:0,x:"-50%"}} exit={{opacity:0,y:6,x:"-50%"}}>
      <span><Icon size={19}/></span>
      <strong>{text}</strong>
      <button aria-label="Dismiss notification" onClick={()=>notify("")}><X size={17}/></button>
    </motion.div>}
  </AnimatePresence>;
}

function Panels() {
  const s = useGame(),
    p = s.panel,
    [ev, Ev] = useState<any[]>([]);
  useEffect(() => {
    if (p === "Notifications" && configured)
      void import("./cloud")
        .then((c) => c.events())
        .then(Ev)
        .catch((e) => notify(e.message));
  }, [p]);
  if (p === "Farm") return null;
  return (
    <motion.div
      className="shade"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={() => open("Farm")}
    >
      <motion.section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={p}
        initial={{ y: 16 }}
        animate={{ y: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2>{p}</h2>
          <button
            className="round"
            aria-label="Close"
            autoFocus
            onClick={() => open("Farm")}
          >
            <X size={19} />
          </button>
        </div>
        {p === "Plant Store" || p === "Inventory" ? (
          <Market key={p} inventory={p === "Inventory"} />
        ) : p === "Unlock plot" ? (
          <>
            <h3>Plot {s.farm.plots.length + 1} of 20</h3>
            <p>This space is reserved for your next plot. Unlock it permanently for 120 PLANTCOINS.</p>
            <p>Balance · {money(s.farm.coins)} PLANTCOINS</p>
            <button className="primary wide" disabled={s.farm.coins < 12000 || s.farm.plots.length >= 20}
              onClick={()=>action({type:"expand"})}>
              {s.farm.coins < 12000 ? "Insufficient PLANTCOINS" : "Unlock for 120 PLANTCOINS"}
            </button>
          </>
        ) : p === "Chests and barn" ? (
          <FarmProgression />
        ) : p === "Missions" ? (
          <MissionRows full />
        ) : p === "Buy PLANTCOINS" ? (
          <BuyCoins />
        ) : p === "Wallet" ? (
          <>
            <div className="wallet plantcoin-balance">
              <div><Coin /> PLANTCOINS</div>
              <strong>{money(s.farm.coins)}</strong>
              <div className="peso-equivalent">
                Peso equivalent
                <b>{pesoEquivalent.format(s.farm.coins / (100 * s.coinsPerPeso))}</b>
              </div>
              <small>{s.coinsPerPeso.toLocaleString("en-US")} PLANTCOINS = ₱1.00</small>
            </div>
            <p>
              Spend PLANTCOINS in the game. The peso equivalent is for reference only.
              Only funded promotional rewards can be withdrawn.
            </p>
            <button className="primary wide" onClick={()=>open("Buy PLANTCOINS")}>
              <Plus size={17}/> Buy PLANTCOINS
            </button>
            <button
              className="setting-row"
              onClick={() => open("Withdraw rewards")}
            >
              <Wallet size={18} />
              Withdraw rewards <ChevronRight size={15} />
            </button>
            <button className="setting-row" onClick={() => open("Recent activity")}>
              <History size={18} />
              Recent activity <ChevronRight size={15} />
            </button>
          </>
        ) : p === "Recent activity" ? (
          <>
            <button className="setting-row" onClick={() => open("Wallet")}>
              <ChevronLeft size={16} /> Back to Wallet
            </button>
            {s.farm.history.length ? (
              <ul className="wallet-history" aria-label="PLANTCOINS activity" tabIndex={0}>
                {s.farm.history.map((h, i) => (
                <li className="setting-row" key={i}>
                  {h.label}
                  <b>
                    {h.amount > 0 ? "+" : ""}
                    {money(h.amount)}
                  </b>
                </li>
                ))}
              </ul>
            ) : (
              <p>Your first purchase or harvest will appear here.</p>
            )}
          </>
        ) : p === "Withdraw rewards" ? (
          <Withdrawals />
        ) : p === "Leaderboard" ? (
          <Leaderboard />
        ) : p === "Notifications" ? (
          <>
            <h3>Farm updates</h3>
            <p>
              {
                s.farm.plots.filter(
                  (v) => v && progress(v, s.now) >= 1 && v.water >= v.needs,
                ).length
              }{" "}
              plots are ready to harvest.
            </p>
            {ev.map((e, i) => (
              <p key={i}>
                {e.name} · ends {new Date(e.until).toLocaleDateString()}
              </p>
            ))}
            <button
              className="primary"
              onClick={() => {
                set({ tool: "harvest", panel: "Farm" });
              }}
            >
              Go to harvest
            </button>
          </>
        ) : p === "Settings" ? (
          <SettingsPanel />
        ) : p === "Game management" ? (
          <Suspense fallback={<progress />}>
            <Admin />
          </Suspense>
        ) : (
          <>
            <p>Welcome to Willow Creek. Your farm grows while you’re away.</p>
            {[
              "Open Inventory and choose a seedling. Tap an empty plot to plant it.",
              "Select the watering can and tap a crop to fill its water level.",
              "Tap a golden wheat marker to harvest ripe crops and collect coins.",
              "Drag to pan, scroll or pinch to zoom, and right-drag or use two fingers to rotate.",
            ].map((v, i) => (
              <div className="guide-step" key={v}>
                <strong>{i + 1}</strong>
                {v}
              </div>
            ))}
            <button
              className="primary wide"
              onClick={() => {
                void action({ type: "tutorial" });
                open("Farm");
              }}
            >
              Back to my farm
            </button>
          </>
        )}
      </motion.section>
    </motion.div>
  );
}
function App() {
  const panel = useGame((s) => s.panel),
    sound = useGame((s) => s.sound),
    f = useGame((s) => s.farm),
    user = useGame((s) => s.user),
    ready = useGame((s) => s.ready);
  const [online, O] = useState(navigator.onLine);
  useEffect(() => {
    const url = new URL(location.href);
    const status = url.searchParams.get("checkout");
    if (status === "cancel") notify("Checkout canceled.");
    else if (status === "return" && user && ready) {
      const id = url.searchParams.get("coinOrder");
      if (id) {
        open("Wallet");
        if (f.lastCoinOrder?.id !== id) {
          notify("Waiting for payment confirmation. Your Wallet will update automatically.");
          return;
        }
        notify(money(f.lastCoinOrder.credit)+" PLANTCOINS added to your Wallet.", "success");
      }
    } else return;
    url.searchParams.delete("checkout");
    url.searchParams.delete("coinOrder");
    history.replaceState(null,"",url);
  }, [user,ready,f.lastCoinOrder?.id]);
  useEffect(() => useGame.subscribe((current, previous) => {
    if (!current.ready || !previous.ready || current.user !== previous.user ||
        current.farm.plots.length <= previous.farm.plots.length) return;
    const index = current.farm.plots.length - 1;
    set({ panel: "Farm", menu: false, tool: "select", selected: index, focusPlot: index });
    notify("Plot " + (index + 1) + " unlocked · Tap it to plant");
  }), []);
  useEffect(() => {
    const t = setInterval(() => set({ now: Date.now() + get().offset }), 500);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        set({ panel: "Farm", selected: null });
        return;
      }
      if (get().panel === "Farm" && tools[Number(e.key) - 1])
        set({ tool: tools[Number(e.key) - 1].id });
    };
    const upd = () => O(navigator.onLine);
    window.addEventListener("online", upd);
    window.addEventListener("offline", upd);
    window.addEventListener("keydown", key);
    if (configured)
      void import("./cloud")
        .then((c) => c.connect())
        .catch((e) => notify(e.message));
    return () => {
      clearInterval(t);
      window.removeEventListener("online", upd);
      window.removeEventListener("offline", upd);
      window.removeEventListener("keydown", key);
    };
  }, []);
  useEffect(() => {
    if (user && ready && f.tutorial) open("Farm guide");
  }, [user, ready]);
  useEffect(() => {
    if (!sound) return;
    const wind = new Howl({ src: ["/wind.wav"], loop: true, volume: 0.14 });
    const start = () => wind.play();
    window.addEventListener("pointerdown", start, { once: true });
    return () => {
      wind.unload();
      window.removeEventListener("pointerdown", start);
    };
  }, [sound]);
  return (
    <div className="app">
      <Header />
      <main>
        <div className="scene">
          <Suspense
            fallback={
              <div className="loading">
                Loading Willow Creek <progress />
              </div>
            }
          >
            <Scene />
          </Suspense>
        </div>
        {user && !ready ? (
          <div className="loading">
            {get().verified
              ? "Connecting to your farm…"
              : "Verify your email to open your farm."}
            <button className="mini" onClick={() => open("Settings")}>
              Account settings
            </button>
          </div>
        ) : (
          <GameHud />
        )}
      </main>
      <footer>
        <div className="nav">
          {nav.map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={panel === label ? "current" : ""}
              onClick={() => open(label)}
            >
              <Icon size={20} />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <div className="save">
          <span className="live-dot" />
          {!online
            ? "Offline"
            : user
              ? ready
                ? "Farm synced"
                : "Connecting"
              : "Guest farm saved"}
        </div>
      </footer>
      <AnimatePresence>
        <Panels />
      </AnimatePresence>
      <GameAlert />
    </div>
  );
}
function AdminPortal() {
  const { user, admin, verified, ready, toast } = useGame();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    document.title = "PlantEarn | Admin portal";
    if (configured) void import("./cloud").then(c => c.connect())
      .catch(() => setError("Unable to connect. Reload the page to retry."));
  }, []);
  const authorized = user && verified && admin;
  return (
    <div className="shade admin-portal">
      <section className="modal">
        <div className="modal-head">
          <h2>{authorized ? "Game management" : "Admin sign in"}</h2>
          <a href="/">Back to farm</a>
        </div>
        {!configured ? <p>Firebase sign-in is unavailable.</p> : user ? (
          <>
            <div className="modal-head">
              <small>{user}</small>
              <button className="mini" onClick={async () => {
                await (await import("./cloud")).logout();
                setError("");
              }}>Sign out</button>
            </div>
            {authorized ? <Suspense fallback={<progress />}><Admin /></Suspense>
              : verified && !ready ? <p>Checking admin access…</p>
              : <p role="alert">Sign in with a verified administrator account.</p>}
          </>
        ) : (
          <form onSubmit={async e => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            setPending(true);
            setError("");
            try {
              const cloud = await import("./cloud");
              await cloud.login(String(data.get("email")).trim(), String(data.get("password")), false);
            } catch {
              setError("Sign-in failed. Check your email, password and connection.");
            } finally {
              setPending(false);
            }
          }}>
            <label>Email address<input name="email" type="email" autoComplete="username" required /></label>
            <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
            <button className="primary wide" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
        {toast && <p role="status">{toast}</p>}
      </section>
    </div>
  );
}
const adminRoute = ["/admin", "/admin/"].includes(location.pathname);
createRoot(document.getElementById("root")!).render(adminRoute ? <AdminPortal /> : <App />);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
