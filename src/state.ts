import { create } from "zustand";
import { Howl } from "howler";
import {
  catalog,
  demoFarm,
  act,
  defaultPesoPrices,
} from "../functions/game.js";
export type Item = {
  name: string;
  price: number;
  rarity: string;
  kind: string;
  available: boolean;
  color: string;
  reward?: number;
  duration?: number;
  water?: number;
  models?: string[];
  image?: string;
  artStyle?: string;
  stages?: number[];
  until?: number;
};
export type Plot = {
  legends?: boolean;
  until?: number;
  rarity?: string;
  fertilized?: boolean;
  id: string;
  start: number;
  water: number;
  duration: number;
  reward: number;
  needs: number;
  stages: number[];
};
export type Farm = {
  lastCoinOrder?: {id:string; credit:number};
  economyVersion?: number;
  emergencyWater?: number;
  stats?: Record<string,number>;
  barnLevel?: number;
  capacity?: number;
  dailyWater?: number;
  waterDay?: string;
  chests?: Record<string,number>;
  collection?: string[];
  layout?: { x: number; z: number }[];
  coins: number;
  lifetimeEarnings: number;
  xp: number;
  inventory: Record<string, number>;
  plots: (Plot | null)[];
  objects: { id: string; x: number; z: number }[];
  theme: string;
  counts: Record<string, number>;
  history: { amount: number; time: number; label: string }[];
  claimed: string[];
  tutorial: boolean;
};
export const money = (v: number) =>
  (v / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });
export { modelUrl } from "./plantArt";
function guest(): Farm {
  try {
    const v = JSON.parse(localStorage.getItem("pe-farm-v1") || "null");
    if (v?.plots && v.counts) {
      v.lifetimeEarnings ??= v.history.reduce(
        (total: number, entry: { amount: number }) => total + Math.max(0, entry.amount), 0,
      );
      return v;
    }
  } catch {}
  return demoFarm(Date.now()) as Farm;
}
type State = {
  pesoPrices: Record<string, number | null>;
  coinsPerPeso: number;
  farm: Farm;
  items: Record<string, Item>;
  user: string;
  admin: boolean;
  verified: boolean;
  ready: boolean;
  now: number;
  offset: number;
  tool: string;
  seed: string;
  selected: number | null;
  focusPlot: number | null;
  panel: string;
  toast: string;
  tone: "info" | "success" | "error";
  quality: string;
  sound: boolean;
  menu: boolean;
  fx: { type: string; index: number; time: number; amount?: number } | null;
};
export const useGame = create<State>(() => ({
  pesoPrices: defaultPesoPrices,
  coinsPerPeso: 100,
  farm: guest(),
  items: catalog,
  user: "",
  verified: false,
  admin: false,
  ready: true,
  now: Date.now(),
  offset: 0,
  tool: "select",
  seed: "starter",
  selected: null,
  focusPlot: null,
  panel: "Farm",
  toast: "",
  tone: "info",
  quality: localStorage.getItem("pe-quality") || "Auto",
  sound: localStorage.getItem("pe-sound") !== "off",
  menu: false,
  fx: null,
}));
export const set = useGame.setState,
  get = useGame.getState;
let timer: ReturnType<typeof setTimeout>;
export function notify(toast: string, tone: State["tone"] = "info") {
  clearTimeout(timer);
  set({ toast, tone });
  if (toast) timer = setTimeout(() => set({ toast: "" }), tone === "error" ? 6500 : 4000);
}
const sounds = new Map<string, Howl>();
export function play(name: string) {
  if (!get().sound) return;
  if (!sounds.has(name))
    sounds.set(name, new Howl({ src: ["/" + name + ".wav"], volume: 0.35 }));
  sounds.get(name)?.play();
}
export const configured = !!import.meta.env.VITE_FIREBASE_API_KEY;
let remote: ((a: any) => Promise<any>) | undefined;
export function remoteHandler(fn: typeof remote) {
  remote = fn;
}
export function restoreGuest() {
  set({
    focusPlot: null,
    farm: guest(),
    user: "",
    admin: false,
    verified: false,
    ready: true,
    offset: 0,
    selected: null,
  });
}
let busy = false;
export async function action(a: {
  type: string;
  id?: string;
  index?: number;
  x?: number;
  z?: number;
}, onDiscovery?: (id: string) => void) {
  if (busy || !get().ready) {
    notify("Your farm is syncing.");
    return false;
  }
  busy = true;
  try {
    let amount=0, discovered="";
    if (get().user) {
      if (!get().verified || !remote)
        throw Error("Verify your email to open your farm.");
      const reply=await remote({ ...a, requestId: crypto.randomUUID() });
      amount=reply.result?.amount??0; discovered=reply.result?.discovered??"";
    } else {
      const f = act(get().farm, a, get().items, Date.now()) as Farm;
      amount=f.coins-get().farm.coins;
      if(a.type==="openChest") discovered=Object.keys(f.inventory).find(id=>f.inventory[id]>(get().farm.inventory[id]??0))??"";
      localStorage.setItem("pe-farm-v1", JSON.stringify(f));
      set({ farm: f });
    }
    if (["plant", "water", "harvest"].includes(a.type)) {
      play(a.type);
      set({ fx: { type: a.type, index: a.index!, time: Date.now(), amount } });
    }
    if (discovered && onDiscovery) {
      onDiscovery(discovered);
      return true;
    }
    if (a.type === "expand") return true;
    notify(
      (
        {
          water: "Plant watered",
          harvest: "Harvest collected · +"+money(amount)+" PTS",
          harvestAll: "Harvest collected · +"+money(amount)+" PTS",
          openChest: "Discovered "+(get().items[discovered]?.name??"a seed"),
          plant: "Seedling planted",
          buy: "Purchase complete",
          buyChest: a.id+" chest added to inventory",
          claim: "Mission reward collected",
          place: "Decoration placed",
          theme: "Theme applied",
          tutorial: "Welcome to your farm",
        } as Record<string, string>
      )[a.type] || "Farm saved", "success",
    );
    return true;
  } catch (e) {
    notify((e as Error).message, "error");
    return false;
  } finally {
    busy = false;
  }
}
export function tapPlot(i: number) {
  const s = get(),
    p = s.farm.plots[i];
  set({ selected: i });
  if (s.tool === "water" && p) void action({ type: "water", index: i });
  else if (s.tool === "plant" && !p)
    void action({ type: "plant", index: i, id: s.seed });
  else if (s.tool === "harvest" && p)
    void action({ type: "harvest", index: i });
  else if (!p && s.tool === "select") set({ panel: "Inventory" });
}
