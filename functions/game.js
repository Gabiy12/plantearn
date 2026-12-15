import { tiers, varieties, grown, prepare, legendsAction } from "./legends.js";
export const catalog = {
  ...varieties,
  starter: {
    name: "Starter Seedling",
    rarity: "Free",
    price: 0,
    reward: 50,
    duration: 60,
    water: 1,
    color: "#74a245",
    available: true,
    kind: "plant",
  },
  clover: {
    name: "Meadow Clover",
    rarity: "Free",
    price: 0,
    reward: 15,
    duration: 90,
    water: 1,
    color: "#78a74c",
    available: true,
    kind: "plant",
  },
  carrots: {
    name: "Sunrise Carrots",
    rarity: "Common",
    price: 100,
    reward: 75,
    duration: 120,
    water: 1,
    color: "#f18b35",
    available: true,
    kind: "plant",
  },
  berries: {
    name: "Ruby Berries",
    rarity: "Rare",
    price: 300,
    reward: 150,
    duration: 240,
    water: 2,
    color: "#cb4947",
    available: true,
    kind: "plant",
  },
  sunflower: {
    name: "Golden Sunflower",
    rarity: "Epic",
    price: 500,
    reward: 200,
    duration: 300,
    water: 2,
    color: "#ffc637",
    available: true,
    kind: "plant",
  },
  crystal: {
    name: "Moonflower",
    rarity: "Legendary",
    price: 1000,
    reward: 400,
    duration: 480,
    water: 3,
    color: "#bf8de3",
    available: true,
    kind: "plant",
  },
  flowers: {
    name: "Wildflower Bed",
    image: "/farm-items/wildflower-bed.png",
    rarity: "Decoration",
    price: 200,
    available: true,
    kind: "decor",
    color: "#edba49",
  },
  plots: {
    name: "Single Farm Plot",
    image: "/farm-items/farm-plot.png",
    rarity: "Upgrade",
    price: 400,
    available: true,
    kind: "upgrade",
    color: "#85ab55",
  },
  greenhouse: {
    name: "Garden Greenhouse",
    image: "/farm-items/greenhouse.png",
    rarity: "Upgrade",
    price: 800,
    available: true,
    kind: "decor",
    color: "#83b7ac",
  },
  pond: {
    name: "Lily Pond",
    image: "/farm-items/lily-pond.png",
    rarity: "Decoration",
    price: 500,
    available: true,
    kind: "decor",
    color: "#72b3b2",
  },
  house: {
    name: "Orchard Cottage",
    image: "/farm-items/orchard-cottage.png",
    rarity: "Upgrade",
    price: 1200,
    available: true,
    kind: "decor",
    color: "#dd9e6d",
  },
  storage: {
    name: "Storage Shed",
    image: "/farm-items/storage-shed.png",
    rarity: "Upgrade",
    price: 600,
    available: true,
    kind: "decor",
    color: "#b4936c",
  },
  autumn: {
    name: "Autumn Meadow",
    rarity: "Theme",
    price: 0,
    available: true,
    kind: "theme",
    color: "#d29853",
  },
  mint: {
    name: "Spearmint",
    rarity: "Uncommon",
    price: 0,
    reward: 100,
    duration: 180,
    water: 1,
    color: "#76ac85",
    available: true,
    kind: "plant",
  },
  spring: {
    name: "Spring Meadow",
    rarity: "Theme",
    price: 0,
    available: true,
    kind: "theme",
    color: "#92b870",
  },
  blossom: {
    name: "Blossom Orchard",
    rarity: "Theme",
    price: 0,
    available: true,
    kind: "theme",
    color: "#e5afb8",
  },
};
export const pesoTiers = {
  plots: "Plot",
  carrots: "Common",
  mint: "Uncommon",
  berries: "Rare",
  sunflower: "Epic",
  crystal: "Legendary",
};
export const defaultPesoPrices = {
  Plot: 15000,
  Common: 2000,
  Uncommon: null,
  Rare: null,
  Epic: null,
  Legendary: null,
};
export const freeDesigns = ["spring", "blossom", "autumn"];
export function saleTier(id, item) {
  if (id === "plots") return "Plot";
  if (
    item?.kind === "plant" &&
    Object.hasOwn(defaultPesoPrices, item.rarity) &&
    item.rarity !== "Plot"
  )
    return item.rarity;
  return Object.hasOwn(pesoTiers, id) ? pesoTiers[id] : null;
}
export function plotPosition(i) {
  if(i>=18) return {x:-3.5+(i-18)*2.9,z:16};
  return {
    x: -3.5 + (i % 3) * 2.9 + (i >= 6 ? 6 : 0),
    z: (i >= 6 ? 10 + (i >= 12 ? 6 : 0) : 2) + Math.floor((i % 6) / 3) * 3,
  };
}
export function newFarm(config = {}) {
  return {
    coins: 0,
    lifetimeEarnings: 0,
    xp: 0,
    inventory: { starter: 1 },
    layout: Array.from({ length: config.starterPlots ?? 6 }, (_, i) =>
      plotPosition(i),
    ),
    plots: Array(config.starterPlots ?? 6).fill(null),
    objects: [],
    theme: "spring",
    counts: { plant: 0, water: 0, harvest: 0 },
    history: [],
    claimed: [],
    tutorial: true,
  };
}
export function demoFarm(now) {
  const f = newFarm();
  f.coins = 125000;
  f.xp = 340;
  f.inventory.carrots = 2;
  f.plots = [
    ["carrots", 1],
    ["starter", 0.65],
    ["berries", 1],
    ["sunflower", 0.8],
    ["starter", 0.3],
    null,
  ].map((v) =>
    v
      ? cycle(
          v[0],
          catalog[v[0]],
          now - catalog[v[0]].duration * 1000 * v[1],
          v[1] === 1 ? catalog[v[0]].water : 0,
        )
      : null,
  );
  return f;
}
function cycle(id, item, start, water = 0) {
  return {
    id,
    start,
    water,
    duration: item.duration,
    reward: item.reward,
    needs: item.water,
    stages: item.stages ?? [0, 0.15, 0.5, 1],
  };
}
export function progress(p, now) {
  if (p.legends) return Math.min(1,grown(p,now)/(p.duration*1000));
  return Math.min(1, Math.max(0, (now - p.start) / (1000 * p.duration)));
}
export const missions = [
  { key: "plant", title: "Plant 3 seedlings", target: 3, bonus: 200 },
  { key: "water", title: "Water 5 plants", target: 5, bonus: 300 },
  { key: "harvest", title: "Harvest 3 crops", target: 3, bonus: 500 },
];
function check(ok, msg) {
  if (!ok) throw Error(msg);
}
export function act(old, a, items, now, config = {}, draw = n => Math.floor(Math.random()*n)) {
  const f = structuredClone(old),
    i = a.index,
    id = a.id,
    item = Object.hasOwn(items, id) ? items[id] : null,
    p = f.plots[i];
  if (["plant", "water", "harvest"].includes(a.type))
    check(
      Number.isInteger(i) && i >= 0 && i < f.plots.length,
      "Choose an unlocked plot.",
    );
  f.layout ??= f.plots.map((_, i) => plotPosition(i));
  const add = (k, n) => {
    f.inventory[k] = (f.inventory[k] ?? 0) + n;
  };
  const record = (amount, label) => {
    f.coins += amount;
    if(amount<0) {
      const field=({buyChest:"chestExpenses",expand:"plotExpenses",upgradeWater:"waterExpenses"})[a.type]??"shopExpenses";
      f.stats[field]-=amount;
    }
    if (["harvest","harvestAll","claim"].includes(a.type)) f.lifetimeEarnings += amount;
    f.history.unshift({ amount, label, time: now });
    f.history = f.history.slice(0, 50);
  };
  prepare(f, now);
  if (legendsAction(f,a,now,draw,record,plotPosition,items)) return f;
  switch (a.type) {
    case "buy":
      check(!(f.economyVersion===2 && item?.kind==="plant"),"Discover seeds from mystery chests.");
      check(item?.available && id !== "starter", "This item is unavailable.");
      check(!saleTier(id, item), "This item requires a peso purchase.");
      check(
        !freeDesigns.includes(id),
        "Select this free farm design to apply it.",
      );
      check(!item.until || item.until > now, "Season ended.");
      check(f.coins >= item.price, "More coins needed.");
      if (item.kind === "upgrade") {
        check(
          f.plots.length + (f.reservedPlots ?? 0) + 3 <=
            (config.maxPlots ?? 18),
          "Plot limit reached.",
        );
        for (let n = 0; n < 3; n++) {
          f.layout.push(plotPosition(f.plots.length));
          f.plots.push(null);
        }
      } else add(id, 1);
      record(-item.price, item.name);
      break;
    case "place":
      check(
        item?.kind === "decor" && f.inventory[id] > 0,
        "Select an owned decoration.",
      );
      check(
        Number.isFinite(a.x) &&
          Number.isFinite(a.z) &&
          Math.abs(a.x) <= 24 &&
          Math.abs(a.z) <= 18,
        "Outside your farm.",
      );
      check(f.objects.length < 100, "Decoration limit reached.");
      for (let index = 0; index < 20; index++) {
        const position = f.layout[index] ?? plotPosition(index);
        check(Math.abs(a.x-position.x)>1.35 || Math.abs(a.z-position.z)>1.36,
          "This space is reserved for a farm plot.");
      }
      add(id, -1);
      f.objects.push({ id, x: a.x, z: a.z });
      break;
    case "theme":
      check(
        item?.kind === "theme" &&
          (f.inventory[id] > 0 || (freeDesigns.includes(id) && item.available)),
        "Theme unavailable.",
      );
      f.theme = id;
      break;
    case "plant":
      check(
        !p && item?.kind === "plant" && f.inventory[id] > 0,
        "Select a seed and an empty plot.",
      );
      add(id, -1);
      f.plots[i] = cycle(id, item, now);
      if (id.startsWith("seed-")) Object.assign(f.plots[i],{legends:true, accumulated:0, wateredAt:0, until:0, cost:tiers[item.rarity][0], rarity:item.rarity, needs:Math.ceil(item.duration/43200)});
      f.counts.plant++;
      f.xp += 3;
      break;
    case "water":
      check(p && p.water < p.needs, "This plant has enough water.");
      p.water++;
      f.counts.water++;
      f.xp++;
      break;
    case "harvest":
      check(
        p && progress(p, now) >= 1 && p.water >= p.needs,
        "This crop needs more time or water.",
      );
      record(p.reward, "Harvest");
      p.start = now;
      p.water = 0;
      f.xp += 10;
      f.counts.harvest++;
      break;
    case "claim": {
      const m = missions.find((v) => v.key === id);
      check(
        m && f.counts[id] >= m.target && !f.claimed.includes(id),
        "Mission is incomplete or claimed.",
      );
      record(m.bonus, m.title);
      f.claimed.push(id);
      break;
    }
    case "tutorial":
      f.tutorial = false;
      break;
    default:
      throw Error("Unknown farm action.");
  }
  return f;
}
