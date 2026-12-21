import { chromium } from "playwright-core";
import { mkdtempSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { indiaDay, fullDate } from "../shared.js";
process.env.STORE_MODE = "demo";
process.env.DEMO_DIR = mkdtempSync(join(tmpdir(), "geetai-browser-"));
process.env.PORT = "0";
const { server } = await import("../backend/server.js");
if (!server.listening) await new Promise((r) => server.once("listening", r));
const baseURL = "http://127.0.0.1:" + server.address().port;
mkdirSync("test-results", { recursive: true });
const browser = await chromium.launch({
  channel: process.env.BROWSER || "chrome",
});
const issues = [];
const button = (p, name) =>
  p.getByRole("button", { name, exact: true }).first();
const click = (p, name) => button(p, name).click();
async function shot(p, label) {
  await p.waitForTimeout(180);
  const width = p.viewportSize().width;
  const result = await p.evaluate(() => [
    document.documentElement.scrollWidth - innerWidth,
    [...document.images]
      .filter((x) => x.complete && !x.naturalWidth)
      .map((x) => x.src),
  ]);
  if (result[0] > 1 || result[1].length) issues.push([label, width, result]);
  await p.screenshot({
    path: "test-results/" + label + "-" + width + ".jpg",
    fullPage: false,
  });
}
try {
  for (const width of process.env.WIDTH
    ? [+process.env.WIDTH]
    : [390, 820, 1440]) {
    const ctx = await browser.newContext({
      baseURL,
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
    });
    ctx.setDefaultTimeout(9500);
    ctx.on("page", (p) => {
      p.on("pageerror", (e) => {
        issues.push(e.message);
        console.error(e.message);
      });
      p.on("response", (r) => {
        if (r.status() >= 400 && !r.url().endsWith("demo/otp"))
          issues.push(r.status() + " " + r.url());
      });
      p.on("console", (m) => {
        if (m.type() === "error" && !m.text().includes("400 (Bad Request)"))
          issues.push(m.text().slice(0, 150));
      });
    });
    const p = await ctx.newPage(),
      a = await ctx.newPage();
    await p.goto("/");
    await p.waitForSelector(".hero");
    await p.locator("#search").fill("काजू");
    await p.locator(".suggest a").first().click();
    await p.locator(".detail select").first().selectOption("W240");
    await p.locator(".detail select").last().selectOption({ label: "500 g" });
    assert.match(await p.locator(".detail .price").innerText(), /650/);
    await click(p, "Add to Cart");
    await p.waitForSelector("dialog");
    await shot(p, "login");
    if (width === 820) {
      await p.locator("input[type=tel]").fill("9876543210");
      await click(p, "Continue with OTP");
      await p.locator(".otp input").first().fill("000000");
      await click(p, "Verify & continue");
      await p.getByText(/Incorrect OTP/).waitFor();
      await p.locator(".otp input").first().fill("123456");
      await click(p, "Verify & continue");
    } else {
      await click(p, "Continue with Google");
      await p
        .getByText(width === 390 ? "Jay Gaikwad" : "Ananya Patil")
        .first()
        .click();
    }
    await p.locator('header a[href="/cart"] small').waitFor();
    await p.goto("/shop/dry-fruits");
    const card = p.locator("article").filter({ hasText: "Almonds" }).first();
    await click(card, "Add to Cart");
    await card.locator(".counter").waitFor();
    await click(card, "Increase");
    await click(card, "Decrease");
    await p.locator('header a[href="/cart"]').click();
    await p.waitForSelector(".cartProduct");
    await p.reload();
    await p.waitForSelector(".cartProduct");
    assert.equal(await p.locator(".cartProduct").count(), 2);
    assert.ok(
      (await p.locator(".cartProduct select").allTextContents()).length,
    );
    assert.equal(
      await p.locator(".cartProduct select").nth(3).inputValue(),
      "GG102-0-500",
    );
    assert.doesNotMatch(
      await p.locator("body").innerText(),
      /coupon|geetai10/i,
    );
    await shot(p, "basket");
    await click(p, "Place Order");
    await p.waitForSelector("[name=phone]");
    if (width === 820) {
      for (let [k, v] of Object.entries({
        pin: "411001",
        house: "12",
        name: "OTP Buyer",
        building: "Test",
        street: "New road",
        area: "Pune Camp",
      }))
        await p.locator("[name=" + k + "]").fill(v);
      assert.equal(await p.locator("[name=city]").inputValue(), "Pune");
    } else {
      await click(p, "Use demo location · Sangli");
      await p.locator("[name=phone]").fill("9123456789");
    }
    await shot(p, "address");
    await click(p, "Deliver Here");
    const expected = fullDate(indiaDay(Date.now(), width === 820 ? 3 : 1));
    await p.getByText("Your order will be delivered by " + expected).waitFor();
    await shot(p, "summary");
    await click(p, "Continue to payment");
    await p.locator("input[value=COD]").check();
    await p
      .getByText(
        "An additional ₹10 handling charge applies to Cash on Delivery orders.",
      )
      .waitFor();
    await button(p, "Place Order ₹959").waitFor();
    await p.locator("input[value=UPI]").check();
    await button(p, "Pay ₹949").waitFor();
    assert.equal(await p.getByText("COD handling charge").count(), 0);
    await click(p, "Demo QR");
    await p.locator('img[alt*="Non-payable"][src]').waitFor();
    await shot(p, "upi");
    await p.locator("input[value=COD]").check();
    await shot(p, "cod");
    await click(p, "Place Order ₹959");
    await p.getByText("Order Placed Successfully").waitFor();
    const id = p.url().split("/").pop();
    await shot(p, "confirmation");
    await p.reload();
    await p.getByText(id, { exact: true }).waitFor();
    assert.equal(await p.locator(".cartProduct").count(), 0);
    const pdf = p.waitForEvent("download");
    await click(p, "Download Invoice");
    const downloaded = await pdf;
    assert.equal(downloaded.suggestedFilename(), id + ".pdf");
    await downloaded.saveAs("test-results/invoice-" + width + ".pdf");
    await p.locator('main a[href^="/track/"]').first().click();
    await p.waitForSelector(".trackingSteps");
    await a.goto("/admin/login");
    await click(a, "Open demo admin");
    await a.getByText(id, { exact: true }).first().click();
    await click(a, "Confirm Order");
    await p
      .locator(".trackingSteps .now")
      .filter({ hasText: "Order Confirmed" })
      .waitFor();
    await a.locator("input[type=date]").fill(indiaDay(Date.now(), 7));
    await click(a, "Update Expected Delivery Date");
    await p
      .getByText(fullDate(indiaDay(Date.now(), 7)), { exact: true })
      .waitFor();
    await click(a, "Preview WhatsApp Notification");
    await a.locator("dialog").getByText(/₹959/).waitFor();
    await click(a, "Close");
    await shot(a, "admin-details");
    await shot(p, "track");
    if (width === 1440) {
      for (const action of [
        "Start Processing",
        "Mark as Packed",
        "Mark as Shipped",
        "Mark as Out for Delivery",
        "Mark as Delivered",
        "Confirm COD Payment Collection",
      ])
        await click(a, action);
      await p.getByText("Payment · Paid").waitFor();
      await p.getByText(/Delivered on /).waitFor();
    }
    await p.goto("/orders");
    await p.getByText(id, { exact: true }).waitFor();
    await shot(p, "history");
    if (width === 390) {
      await p.goto("/product/almonds");
      await click(p, "Add to Cart");
      await p.waitForSelector(".badge");
      for (const method of ["UPI", "Card"]) {
        await p.goto("/product/cashews");
        await p.waitForSelector("header .badge");
        await click(p, "Increase");
        await click(p, "Buy now");
        await click(p, "Deliver Here");
        await click(p, "Continue to payment");
        await p.locator("input[value=" + method + "]").check();
        if (method === "UPI") {
          await click(p, "Simulate failure");
          await p.getByText(/Simulated payment failed/).waitFor();
        } else {
          assert.equal(
            await p.locator(".payOption input[readonly]").count(),
            4,
          );
          await shot(p, "card");
        }
        await click(p, method === "UPI" ? "Simulate Payment" : "Pay Now");
        await p.getByText("Payment · Paid").waitFor();
        const oid = p.url().split("/").pop();
        await p.locator('main a[href^="/track/"]').first().click();
        if (method === "UPI") {
          p.once("dialog", (d) => d.accept("Changed my mind"));
          await click(p, "Cancel order");
          await p.getByText("Changed my mind").first().waitFor();
        } else {
          await click(a, "Back");
          await a.getByText(oid, { exact: true }).first().click();
          a.once("dialog", (d) => d.accept("Unavailable"));
          await click(a, "Reject Order");
          await p.getByText("Unavailable", { exact: true }).first().waitFor();
        }
        await p.goto("/cart");
        await p.waitForSelector(".cartProduct");
        assert.equal(await p.locator(".cartProduct").count(), 1);
        assert.match(await p.locator(".cartProduct").innerText(), /Almonds/);
      }
    }
    console.log("Passed shopping flow at", width);
    await ctx.close();
  }
  assert.deepEqual(issues, []);
} catch (e) {
  console.error(issues);
  for (const c of browser.contexts())
    for (const tab of c.pages()) {
      if (tab.url() === "about:blank") continue;
      console.log(
        tab.url(),
        (await tab.locator("body").innerText()).slice(0, 950),
      );
      await tab.screenshot({
        path:
          "test-results/fail-" +
          (tab.url().includes("admin") ? "admin" : "shop") +
          ".jpg",
      });
    }
  throw e;
} finally {
  await browser.close();
  server.close();
}
