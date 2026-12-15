import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1365, height: 850 },
  });
  const errors = [];
  page.on("requestfailed", (r) =>
    console.log("request failed", r.url(), r.failure()),
  );
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log("PAGE ERROR", e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.log("console", m.text().slice(0, 160));
  });
  await page.goto(process.env.PLANTEARN_TEST_URL || "http://127.0.0.1:4173", {
    waitUntil: "domcontentloaded",
  });
  await page.getByRole("heading", { name: "Willow Creek Farm" }).waitFor();
  await page
    .getByRole("button", { name: "Harvest plot 1", exact: true })
    .waitFor({ timeout: 90000 });
  await page.waitForTimeout(700);
  await page
    .getByRole("button", { name: "Harvest plot 1", exact: true })
    .click();
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem("pe-farm-v1"))?.counts.harvest === 1,
  );
  console.log("harvest passed");
  await page.getByRole("button", { name: "Leaderboard", exact: true }).click();
  await page.getByRole("heading", { name: "Leaderboard" }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Earnings", exact: true }).getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "Experience", exact: true }).click();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Plant Store", exact: true }).click();
  await page.waitForFunction(() => {
    const icons = [...document.querySelectorAll('.stock img[src^="/plants/"]')];
    return (
      icons.length === 7 &&
      icons.every((img) => img.complete && img.naturalWidth > 0)
    );
  });
  await page.getByRole("button", { name: /Sunrise Carrots Common/ }).click();
  await page
    .getByRole("button", { name: "Buy for ₱20", exact: true })
    .waitFor();
  await page.getByRole("button", { name: /Single Farm Plot Plot/ }).click();
  await page
    .getByRole("button", { name: "Buy for ₱150", exact: true })
    .waitFor();
  await page.getByRole("button", { name: "Designs", exact: true }).click();
  await page.getByRole("button", { name: /Blossom Orchard Theme/ }).click();
  await page.getByRole("button", { name: "Apply free design" }).click();
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem("pe-farm-v1")).theme === "blossom",
  );
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("Graphics quality").selectOption("2D");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator(".fallback").waitFor();
  await page.getByRole("button", { name: "Plant Store", exact: true }).click();
  const listings = page.locator(".stock button");
  for (const listing of await listings.all()) {
    await listing.click();
    const src = await listing.locator("img").getAttribute("src");
    await page.waitForFunction((expected) => {
      const thumbnail = document.querySelector(".stock .chosen img");
      const preview = document.querySelector(".item-preview,.design-preview");
      return [thumbnail, preview].every(
        (img) =>
          img?.getAttribute("src") === expected &&
          img.complete &&
          img.naturalWidth > 0,
      );
    }, src);
  }
  console.log("Every mobile store thumbnail and selected preview loaded.");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Inventory", exact: true }).click();
  await page.getByRole("button", { name: /Use Starter Seedling/ }).click();
  const plots = page.locator('.fallback g[role="button"]');
  await plots.nth(5).locator("polygon").first().click({ force: true });
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem("pe-farm-v1")).counts.plant === 1,
  );
  await page.getByTitle("Water (3)", { exact: true }).click();
  await plots.nth(5).locator("polygon").first().click({ force: true });
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem("pe-farm-v1")).counts.water === 1,
  );
  await page.locator('[data-effect="sprinkler"]').waitFor();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.context().setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator(".fallback").waitFor();
  await page.getByRole("button", { name: "Wallet", exact: true }).click();
  await page.getByRole("heading", { name: "Wallet" }).waitFor();
  await page.getByRole("button", { name: "Recent activity" }).click();
  await page.getByRole("heading", { name: "Recent activity" }).waitFor();
  await page.getByRole("button", { name: "Back to Wallet" }).click();
  await page.getByRole("button", { name: "Withdraw rewards" }).click();
  for (const [method, label] of [
    ["gcash", "GCash mobile number"],
    ["maya", "Maya (PayMaya) mobile number"],
    ["paypal", "PayPal email address"],
  ]) {
    await page.locator(".wallet-methods label").filter({has: page.locator('input[value="' + method + '"]')}).click();
    await page.waitForFunction(k => document.querySelector('img[src="/wallets/' + k + '.svg"]')?.naturalWidth > 0, method);
    await page.getByLabel(label, { exact: true }).waitFor();
  }
  assert.ok(
    await page.getByRole("button", { name: "Request withdrawal" }).isDisabled(),
  );
  assert.equal(errors.length, 0);
  console.log("Production offline reload and wallet passed.");
  console.log(
    "Desktop 3D harvest and purchase, mobile 2D planting and watering, reload persistence passed.",
  );
} finally {
  await browser.close();
}
