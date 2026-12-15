import { catalog, defaultPesoPrices, saleTier, plotPosition } from "./game.js";

export const coinPacks = [20, 50, 100, 200];
export function quoteCoins(amount, expectedRate, rate) {
  if (!Number.isSafeInteger(amount) || !coinPacks.includes(amount / 100))
    throw Error("Choose a valid PLANTCOINS pack.");
  if (!Number.isSafeInteger(rate) || rate < 1 || rate > 1000000 || expectedRate !== rate)
    throw Error("The conversion rate changed. Review the new amount before paying.");
  const credit = amount * rate;
  return { id: "plantcoins", name: (credit / 100).toLocaleString("en-US") + " PLANTCOINS",
    amount, currency: "PHP", credit, coinsPerPeso: rate };
}

export function quotePurchase(
  id,
  expectedAmount,
  storedItem,
  storedPrices,
  now,
) {
  const item = storedItem ?? catalog[id];
  const tier = saleTier(id, item);
  if (!tier || !item) throw Error("Choose a peso-priced item.");
  const amount = { ...defaultPesoPrices, ...storedPrices }[tier];
  if (!item.available || (item.until && item.until <= now))
    throw Error("This item is unavailable.");
  if (!Number.isSafeInteger(amount) || amount <= 0)
    throw Error("This tier has no price yet.");
  if (amount !== expectedAmount)
    throw Error("The price changed. Review the new price before buying.");
  return { id, name: item.name, amount, currency: "PHP" };
}

export function deliverPurchase(farm, order) {
  if (order.id === "plantcoins" && order.credit !== undefined) {
    const coins = farm.coins + order.credit;
    if (!Number.isSafeInteger(coins) || order.credit <= 0) throw Error("Invalid credit");
    const entry = { label: "PLANTCOINS purchase", amount: order.credit, time: Date.now() };
    return { ...farm, coins, history: [entry, ...farm.history].slice(0, 50) };
  }
  if (order.id === "plots") {
    const layout = farm.layout ?? farm.plots.map((_, i) => plotPosition(i));
    return {
      ...farm,
      plots: [...farm.plots, null],
      layout: [...layout, plotPosition(farm.plots.length)],
    };
  }
  return {
    ...farm,
    inventory: {
      ...farm.inventory,
      [order.id]: (farm.inventory[order.id] ?? 0) + 1,
    },
  };
}
