import test from "node:test";
import assert from "node:assert/strict";
import { quotePurchase, deliverPurchase } from "../functions/purchases.js";
import {
  newFarm,
  demoFarm,
  catalog,
  act,
  progress,
} from "../functions/game.js";
const apply = (f, type, opts = {}, now = 1000) =>
  act(f, { type, ...opts }, catalog, now);
test("peso checkout uses the configured price and grants one item", () => {
  const f = newFarm(),
    plot = quotePurchase("plots", 15000, null, {}, 0),
    common = quotePurchase("carrots", 2000, null, {}, 0);
  const expanded = deliverPurchase(f, plot);
  assert.equal(expanded.plots.length, 7);
  assert.equal(expanded.layout.length, 7);
  assert.equal(expanded.coins, f.coins);
  assert.equal(deliverPurchase(f, common).inventory.carrots, 1);
  assert.throws(() => quotePurchase("plots", 150, null, {}, 0));
  assert.throws(() => quotePurchase("mint", 0, null, { Uncommon: null }, 0));
  assert.equal(
    quotePurchase("mint", 3700, null, { Uncommon: 3700 }, 0).amount,
    3700,
  );
});
test("verified starter layout and one free plant", () => {
  const f = newFarm();
  assert.equal(f.plots.length, 6);
  assert.equal(f.inventory.starter, 1);
  assert.equal(f.coins, 0);
  assert.throws(() => apply(f, "buy", { id: "starter" }));
  assert.equal(newFarm({ starterPlots: 9 }).plots.length, 9);
});
test("persistent growth, water and recurring half-coin harvest", () => {
  let f = apply(newFarm(), "plant", { index: 2, id: "starter" });
  assert.equal(f.inventory.starter, 0);
  assert.equal(progress(f.plots[2], 31000), 0.5);
  assert.throws(() => apply(f, "harvest", { index: 2 }, 81000));
  f = apply(f, "water", { index: 2 });
  assert.throws(() => apply(f, "water", { index: 2 }));
  assert.throws(() => apply(f, "harvest", { index: 2 }, 60999));
  f = apply(JSON.parse(JSON.stringify(f)), "harvest", { index: 2 }, 61000);
  assert.equal(f.coins, 50);
  assert.equal(f.plots[2].start, 61000);
  assert.equal(f.plots[2].water, 0);
  assert.throws(() => apply(f, "harvest", { index: 2 }, 61001));
});
test("plant ownership and coordinates", () => {
  const f = newFarm();
  for (const i of [-1, 6, 0.1, "2"])
    assert.throws(() => apply(f, "plant", { index: i, id: "starter" }));
  assert.throws(() => apply(f, "plant", { index: 0, id: "berries" }));
  const next = apply(f, "plant", { index: 0, id: "starter" });
  assert.throws(() => apply(next, "plant", { index: 0, id: "starter" }));
  assert.equal(f.inventory.starter, 1);
});
test("coin purchases, premium exclusivity and persisted decorations", () => {
  let f = demoFarm(1000);
  for (const id of [
    "plots",
    "carrots",
    "mint",
    "berries",
    "sunflower",
    "crystal",
  ])
    assert.throws(() => apply(f, "buy", { id }), /peso purchase/);
  f = apply(f, "buy", { id: "flowers" });
  assert.throws(() => apply(f, "place", { id: "flowers", x: 25, z: 0 }));
  f = apply(f, "place", { id: "flowers", x: 2, z: -3 });
  assert.deepEqual(f.objects, [{ id: "flowers", x: 2, z: -3 }]);
  assert.throws(() => apply(newFarm(), "buy", { id: "carrots" }));
});
test("existing farms can switch between all free designs", () => {
  let f = newFarm();
  for (const id of ["autumn", "blossom", "spring"]) {
    f = apply(f, "theme", { id });
    assert.equal(f.theme, id);
    assert.equal(f.coins, 0);
    assert.equal(f.plots.length, 6);
  }
});
test("missions can be claimed once", () => {
  let f = newFarm();
  assert.throws(() => apply(f, "claim", { id: "water" }));
  f.counts.water = 5;
  f = apply(f, "claim", { id: "water" });
  assert.equal(f.coins, 300);
  assert.throws(() => apply(f, "claim", { id: "water" }));
});
test("catalog availability and cycle settings", () => {
  const f = demoFarm(0);
  assert.throws(() =>
    act(
      f,
      { type: "buy", id: "berries" },
      { ...catalog, berries: { ...catalog.berries, until: 500 } },
      1000,
    ),
  );
  assert.throws(() =>
    act(
      f,
      { type: "buy", id: "carrots" },
      { ...catalog, carrots: { ...catalog.carrots, available: false } },
      1000,
    ),
  );
  const n = act(
    f,
    { type: "plant", index: 5, id: "carrots" },
    {
      ...catalog,
      carrots: {
        ...catalog.carrots,
        duration: 2,
        reward: 42,
        water: 3,
        stages: [0, 0.1, 0.4, 1],
      },
    },
    1000,
  );
  assert.equal(n.plots[5].duration, 2);
  assert.equal(n.plots[5].reward, 42);
  assert.equal(n.plots[5].needs, 3);
});
