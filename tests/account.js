import { chromium } from "playwright-core";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
process.env.STORE_MODE = "demo";
process.env.DEMO_DIR = mkdtempSync(join(tmpdir(), "gg-accounts-"));
process.env.PORT = "0";
const { server } = await import("../backend/server.js");
if (!server.listening) await new Promise((r) => server.once("listening", r));
const baseURL = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  channel: process.env.BROWSER || "chrome",
});
const page = await browser.newPage({
  baseURL,
  reducedMotion: "reduce",
  permissions: [],
  viewport: { width: 1280, height: 960 },
});
page.setDefaultTimeout(12000);
const click = (name) =>
  page.getByRole("button", { name, exact: true }).first().click();
const login = async () => {
  await click("Continue with Google");
  await page.getByText("Rohan Desai").first().click();
};
try {
  await page.goto("/");
  await page.locator('header a[href="/cart"]').click();
  await page.locator("dialog").waitFor();
  assert.equal(new URL(page.url()).pathname, "/");
  await click("Close");
  await page.locator(".card .heart").first().click();
  await login();
  await page.locator(".card .heart[aria-pressed=true]").waitFor();
  await page.locator(".mast .customerMenu>button").click();
  await page.getByText("Saved Addresses", { exact: true }).first().click();
  await click("Use My Current Location");
  await page.getByText(/permission denied or unavailable/).waitFor();
  await click("Use demo location · Sangli");
  await page.locator("[name=phone]").fill("9888888888");
  await click("Save address");
  await page.locator(".addressCard").waitFor();
  await click("Edit");
  await page.locator("[name=pin]").fill("560001");
  assert.equal(await page.locator("[name=state]").inputValue(), "Karnataka");
  await click("Save address");
  await page
    .locator(".addressCard")
    .getByText(/Bengaluru/)
    .waitFor();
  await page.reload();
  await page
    .locator(".addressCard")
    .getByText(/Bengaluru/)
    .waitFor();
  page.once("dialog", (d) => d.accept());
  await click("Delete");
  await page.locator("[name=phone]").waitFor();
  console.log(
    "Passed modal guards, wishlist resume, denied location, addresses and refresh",
  );
  await page.goto("/admin/login");
  await click("Open demo admin");
  await click("Delivery");
  await page.getByText("Pune", { exact: true }).click();
  await page.locator("input[name=days]").fill("6");
  await page.locator("input[name=codCharge]").fill("17");
  await click("Save changes");
  await page.locator("dialog").waitFor({ state: "detached" });
  const config = async () =>
    (await (await page.request.get("/api/catalog")).json()).zones.find(
      (x) => x.name === "Pune",
    );
  assert.equal((await config()).codCharge, 17);
  await click("Settings");
  page.once("dialog", (d) => d.dismiss());
  await click("Reset Demo Data");
  assert.equal((await config()).days, 6);
  page.once("dialog", (d) => d.accept());
  await click("Reset Demo Data");
  await page.locator(".stats").waitFor();
  assert.equal((await config()).days, 3);
  console.log(
    "Passed editable delivery controls, declined reset and confirmed reset",
  );
} finally {
  await browser.close();
  server.close();
}
