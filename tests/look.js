import { chromium } from "playwright-core";
const b = await chromium.launch({ channel: "chrome" });
const page = await b.newPage({ reducedMotion: "reduce" });
page.on("pageerror", (e) => console.log(e.message));
page.on("console", (m) => {
  if (m.type() === "error") console.log(m.text());
});
await page.goto("http://127.0.0.1:5173");
await page.waitForSelector("header", { timeout: 16000 });
for (const [width, height] of [
  [1440, 940],
  [390, 844],
  [820, 1024],
]) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(500);
  await page.screenshot({
    path: "test-results/" + width + ".jpg",
    quality: 85,
  });
}
await b.close();
