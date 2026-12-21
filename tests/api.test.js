import { inflateSync } from "node:zlib";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { indiaDay, arrival, fullDate, zone, stages } from "../shared.js";
process.env.STORE_MODE = "demo";
process.env.PORT = "0";
process.env.DEMO_DIR = mkdtempSync(join(tmpdir(), "gg-api-"));
const { server } = await import("../backend/server.js");
if (!server.listening) await new Promise((r) => server.once("listening", r));
after(() => server.close());
const url = "http://127.0.0.1:" + server.address().port + "/api";
async function req(path, body, token, status = 200) {
  const r = await fetch(url + path, {
    method: body
      ? path.startsWith("/admin/data/") || path === "/me"
        ? "PUT"
        : "POST"
      : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status !== status)
    assert.fail(path + " " + r.status + " " + (await r.text()).slice(0, 250));
  return r.headers.get("content-type").includes("json")
    ? r.json()
    : r.arrayBuffer();
}
const admin = (await req("/demo/admin", {})).token,
  u = (await req("/demo/google", { account: "jay" })).token,
  v = (await req("/demo/otp", { phone: "9123456789", otp: "123456" })).token;
const customer = {
  name: "Jay Demo",
  phone: "9123456789",
  pin: "411001",
  house: "1",
  street: "Sample St",
  area: "Demo Road",
  city: "Pune",
  state: "Maharashtra",
  type: "Home",
};
const items = [{ sku: "GG102-0-500", qty: 1 }];
const order = (more = {}) => ({
  customer,
  method: "COD",
  source: "buy",
  items,
  key: randomUUID(),
  expected: 719,
  prices: [650],
  ...more,
});
const dash = () => req("/admin", null, admin);
const balance = async (id) =>
  (await dash()).inventory.find((x) => x.id === id).stock;
const status = (o, status, reason = "", code = 200) =>
  req("/admin/orders/" + o.id + "/status", { status, reason }, admin, code);
const track = (o) => req("/orders/" + o.id, null, u);
test("signed-in cart, wrong OTP, duplicate login, profile and admin authorization", async () => {
  await req("/orders", order(), null, 401);
  await req("/quote", { items }, null, 401);
  await req("/demo/otp", { phone: "9123456789", otp: "333333" }, null, 400);
  await req("/admin", null, u, 403);
  await req(
    "/me",
    { cart: items, wish: ["cashews"], addresses: [customer] },
    u,
  );
  const login = await req("/demo/google", { account: "jay" });
  const me = await req("/me", null, login.token);
  assert.deepEqual(me.cart, items);
  assert.equal(me.addresses[0].city, "Pune");
});
test("date rules, serviceability and India midnight", async () => {
  const { zones } = await req("/catalog");
  for (const [pin, days] of Object.entries({
    416416: 1,
    416410: 1,
    416001: 2,
    411001: 3,
    400001: 4,
    560001: 5,
    380001: 5,
  }))
    assert.equal(zone(zones, pin).days, days);
  assert.equal(indiaDay("2026-12-21T18:30:00Z", 1), "2026-12-23");
  for (const [d, label] of [
    [-1, "Delivery delayed"],
    [0, "Arriving today"],
    [1, "Arriving tomorrow"],
    [3, "Arriving in 3 days"],
  ])
    assert.equal(arrival({ expectedDate: indiaDay(Date.now(), d) }), label);
  const z = zones.find((z) => z.name === "Pune");
  await req("/admin/data/deliveryZones", { ...z, days: 7, cod: false }, admin);
  await req("/orders", order(), u, 400);
  const q = await req("/quote", { items, pin: "411001", method: "Card" }, u);
  assert.equal(q.expectedDate, indiaDay(Date.now(), 7));
  await req("/admin/data/deliveryZones", { ...z, enabled: false }, admin);
  await req("/quote", { items, pin: "411001" }, u, 400);
  await req("/admin/data/deliveryZones", z, admin);
});
test("payment totals, reserved grams, duplicate submission, cancellation and rejection", async () => {
  const before = await balance("cashews-0"),
    body = order({ source: "cart" });
  await req("/orders", order({ coupon: "GEETAI10" }), u, 400);
  await req("/orders", order({ prices: [5] }), u, 409);
  await req("/orders", order({ expected: 709 }), u, 409);
  const [o, again] = await Promise.all([
    req("/orders", body, u),
    req("/orders", body, u),
  ]);
  assert.deepEqual(o, again);
  await req("/orders/" + o.id, null, v, 404);
  assert.equal((await req("/me", null, u)).cart.length, 0);
  assert.equal(await balance("cashews-0"), before - 500);
  let result = await track(o);
  assert.deepEqual(
    [
      result.subtotal,
      result.productDiscount,
      result.delivery,
      result.codCharge,
      result.total,
      result.payment,
    ],
    [650, 117, 59, 10, 719, "Pending"],
  );
  await req("/orders/" + o.id + "/cancel", { reason: "Test" }, u);
  await status(o, "Cancelled", "Again", 400);
  assert.equal(await balance("cashews-0"), before);
  await req("/me", { cart: items }, u);
  for (const method of ["Card", "UPI"]) {
    const o = await req("/orders", order({ method, expected: 709 }), u);
    const paid = await track(o);
    assert.equal(paid.codCharge, 0);
    assert.equal(paid.payment, "Paid");
    assert.match(paid.transactionId, /^DEMO-/);
    assert.equal((await req("/me", null, u)).cart.length, 1);
    await status(o, "Rejected", "Out of stock");
    assert.equal((await track(o)).payment, "Refund Pending");
  }
  assert.equal(await balance("cashews-0"), before);
});
test("admin rescheduling, complete tracking, invoice, WhatsApp, COD collection and reports", async () => {
  const o = await req(
    "/orders",
    order({ items: [{ ...items[0], qty: 2 }], expected: 1310 }),
    u,
  );
  const expected = indiaDay(Date.now(), 8);
  await req("/admin/orders/" + o.id + "/date", { date: expected }, admin);
  await req("/admin/orders/" + o.id + "/collect", {}, admin, 400);
  for (const s of stages.slice(1)) await status(o, s);
  const delivered = await track(o);
  assert.equal(delivered.payment, "Pending");
  assert.equal(delivered.expectedDate, expected);
  assert.ok(delivered.deliveredAt);
  assert.deepEqual(
    delivered.timeline.map((t) => t.status),
    stages,
  );
  await req("/orders/" + o.id + "/cancel", { reason: "Late" }, u, 400);
  await req("/admin/orders/" + o.id + "/collect", {}, admin);
  await req("/admin/orders/" + o.id + "/collect", {}, admin, 400);
  assert.equal((await track(o)).payment, "Paid");
  const logs = (await dash()).notifications.filter((n) => n.order === o.id);
  assert.equal(logs.length, 9);
  assert.ok(
    logs.every((x) => x.state === "Simulated" && x.message.includes("₹1,310")),
  );
  assert.ok(
    logs
      .find((n) => n.status === "Delivery date updated")
      .message.includes(fullDate(expected)),
  );
  const pdf = await req("/orders/" + o.id + "/invoice", null, u);
  assert.equal(Buffer.from(pdf).toString("ascii", 0, 4), "%PDF");
  const text = [
    ...Buffer.from(pdf)
      .toString("latin1")
      .matchAll(/stream\r?\n([\s\S]+?)\r?\nendstream/g),
  ]
    .map((m) =>
      [
        ...inflateSync(Buffer.from(m[1], "latin1"))
          .toString()
          .matchAll(/<([a-f0-9]+)>/gi),
      ]
        .map((o) => Buffer.from(o[1], "hex").toString())
        .join(""),
    )
    .join("");
  assert.match(text, /COD handling charge\s+INR 10.00/);
  assert.match(text, /Total payable\s+INR 1310.00/);
  assert.ok(text.includes(fullDate(expected)));
  assert.ok((await req("/admin/reports", null, admin)).length);
  const db = JSON.parse(readFileSync(process.env.DEMO_DIR + "/store.json"));
  assert.equal(db.orders[o.id].payment, "Paid");
});
test("new product, variant, overselling protection, restock and demo reset", async () => {
  const p = await req(
    "/admin/data/products",
    { name: "Test", category: "dry-fruits", images: ["/p0.webp"] },
    admin,
  );
  await req("/admin/data/products", { ...p, name: "Edited" }, admin);
  const pack = await req(
    "/admin/data/productVariants",
    {
      sku: "TEST",
      product: p.id,
      grams: 123,
      variety: "Special",
      mrp: 110,
      price: 100,
      stock: 1,
    },
    admin,
  );
  const buy = () =>
    fetch(url + "/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + u,
      },
      body: JSON.stringify(
        order({
          items: [{ sku: pack.sku, qty: 1 }],
          expected: 169,
          prices: [100],
        }),
      ),
    });
  const responses = await Promise.all([buy(), buy()]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 400]);
  const o = await responses.find((r) => r.ok).json();
  assert.equal(await balance(pack.stockId), 0);
  await status(o, "Rejected", "Test");
  assert.equal(await balance(pack.stockId), 1);
  await req("/admin/reset", {}, admin, 400);
  await req("/admin/reset", { confirm: "RESET" }, admin);
  assert.equal((await dash()).products.length, 34);
  await req("/me", null, u, 401);
});
