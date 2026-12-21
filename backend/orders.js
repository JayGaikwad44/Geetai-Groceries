import { indiaDay, stages, zone, totals } from "../shared.js";
import { notify, payment } from "./simulation.js";
import { randomBytes, createHash } from "node:crypto";
import { z } from "zod";
import { transaction, get, check, demo, env, valid } from "./db.js";
import { stamp } from "./sample.js";
export const id = z.string().refine(valid),
  str = z.string().trim().max(300);
export const lines = z
  .array(z.object({ sku: id, qty: z.number().int().min(1).max(99) }))
  .max(40);
export const pin = z.string().regex(/^[1-9]\d{5}$/),
  phone = z.string().regex(/^[6-9]\d{9}$/);
export const address = z
  .object({
    name: str.min(2),
    phone,
    email: z.string().email().or(z.literal("")).optional(),
    alternate: phone.or(z.literal("")).optional(),
    house: str.min(1),
    building: str.optional(),
    street: str.min(2),
    area: str.min(2),
    type: z.enum(["Home", "Work", "Other"]),
    isDefault: z.boolean().default(false),
    landmark: str.optional(),
    city: str.min(2),
    state: str.min(2),
    pin,
    instructions: str.optional(),
    whatsapp: phone.or(z.literal("")).optional(),
    consent: z.boolean().default(false),
  })
  .transform((a) => ({
    ...a,
    address: [a.house, a.building, a.street, a.area].filter(Boolean).join(", "),
  }));
const base = z.object({
  items: lines.min(1),
  pin: pin.or(z.literal("")).optional(),
  method: z.enum(["COD", "UPI", "Card"]).default("UPI"),
});
const checkout = base
  .extend({
    customer: address,
    method: z.enum(["COD", "UPI", "Card"]),
    key: z.string().uuid(),
    expected: z.number(),
    prices: z.array(z.number()).max(40),
    source: z.enum(["cart", "buy"]).default("cart"),
  })
  .strict();
export async function quote(t, input, final = false) {
  const cart = input.items,
    p = input.customer?.pin || input.pin;
  check(new Set(cart.map((i) => i.sku)).size === cart.length, "Duplicate pack");
  const items = [],
    stock = new Map();

  for (let line of cart) {
    const v = await t.get("productVariants", line.sku);
    check(v?.enabled, "Pack unavailable");
    const product = await t.get("products", v.product);
    check(
      product?.enabled &&
        (await t.get("categories", product.category))?.enabled,
      "Product unavailable",
    );
    let s = stock.get(v.stockId) || (await t.get("inventory", v.stockId));
    s.stock -= line.qty * (v.loose ? v.grams : 1);
    stock.set(s.id, s);
    check(
      s.stock >= 0,
      "Insufficient stock for " + product.name + " " + v.variety,
    );
    if (final)
      check(
        input.prices[items.length] === v.price,
        "Price changed. Refresh your cart.",
        409,
      );
    items.push({
      name: product.name,
      product: v.product,
      category: product.category,
      variety: v.variety,
      grams: v.grams,
      ...line,
      image: v.images?.[0] || product.images[0],
      price: v.price,
      mrp: v.mrp,
      stockId: v.stockId,
      loose: v.loose,
    });
  }
  const z = zone(await t.list("deliveryZones"), p);
  if (p) check(z, "Delivery is unavailable for this PIN");
  check(
    input.method !== "COD" || z?.cod !== false,
    "Cash on Delivery unavailable",
  );
  const amount = totals(items, z, input.method);
  if (final) check(amount.subtotal >= z.minimum, "Minimum order ₹" + z.minimum);
  return {
    items,
    ...amount,
    expectedDate: z ? indiaDay(Date.now(), z.days ?? 5) : "",
    stock,
  };
}
export const preview = async (req, res) =>
  res.json(
    await transaction(async (t) => {
      let { stock, ...result } = await quote(t, base.parse(req.body));
      return result;
    }),
  );

export const stopped = (s) => ["Cancelled", "Rejected"].includes(s);
const digest = (s) => createHash("sha256").update(s).digest("hex");
export const online = () => demo;
function inventory(t, s, order, reason, delta) {
  t.put("inventory", s);
  t.log("inventoryLogs", {
    stockId: s.id,
    order,
    reason,
    delta,
    balance: s.stock,
  });
}
export const queue = notify;
export async function place(req, res) {
  const input = checkout.parse(req.body),
    key = digest(input.key),
    uid = req.uid || "";
  check(demo, "This checkout is for local demonstration only", 403);
  if (input.source === "buy")
    check(input.items.length === 1, "Buy Now is for one pack");
  let order = await transaction(async (t) => {
    const old = await t.get("requests", key);
    if (old) {
      check(
        old.uid === uid && old.hash === digest(JSON.stringify(input)),
        "Checkout changed. Return to your cart.",
        409,
      );
      return t.get("orders", old.order);
    }
    if (input.source === "cart") {
      const cart = await t.get("carts", uid);
      check(
        cart &&
          input.items.every((l) =>
            cart.items.some((i) => i.sku === l.sku && i.qty === l.qty),
          ),
        "Cart changed. Review your items.",
        409,
      );
      t.put("carts", {
        ...cart,
        items: cart.items.filter(
          (i) => !input.items.some((l) => l.sku === i.sku),
        ),
      });
    }
    let { stock, ...q } = await quote(t, input, true);
    check(
      q.total === input.expected,
      "Order total changed. Review your cart.",
      409,
    );
    const id = "GG-" + randomBytes(7).toString("hex").toUpperCase();
    let o = t.put("orders", {
      ...q,
      id,
      uid,
      customer: input.customer,
      method: input.method,
      ...payment(input.method),
      tracking: randomBytes(32).toString("hex"),
      status: stages[0],
      timeline: [{ status: stages[0], at: stamp() }],
    });
    for (const s of stock.values())
      inventory(
        t,
        s,
        id,
        "Reserved",
        s.stock - (await t.get("inventory", s.id)).stock,
      );
    t.put("requests", {
      id: key,
      order: id,
      uid,
      hash: digest(JSON.stringify(input)),
    });
    t.put("payments", {
      id,
      amount: q.total,
      method: o.method,
      status: o.payment,
      paymentId: o.transactionId || "",
    });
    notify(t, o);
    return o;
  });
  res.json({ id: order.id, tracking: order.tracking });
}
export async function owned(req, res, next) {
  let o = await get("orders", req.params.id);
  check(
    o &&
      (req.admin ||
        (req.uid && o.uid === req.uid) ||
        (o.tracking && o.tracking === req.headers["x-tracking"])),
    "Order not found or private link required",
    404,
  );
  req.order = o;
  next();
}
export async function transition(
  orderId,
  status,
  reason = "",
  actor = "system",
  customer = false,
) {
  return transaction(async (t) => {
    const o = await t.get("orders", orderId);
    check(o && !stopped(o.status) && o.status !== "Delivered", "Order closed");
    if (customer)
      check(
        o.uid === actor &&
          status === "Cancelled" &&
          stages.indexOf(o.status) < 4,
        "Cancellation is only available before shipping",
        403,
      );
    if (actor === "expiry")
      check(o.payment !== "Paid" && o.method === "Online", "Already paid");
    if (stopped(status)) {
      check(
        reason.trim() && (status !== "Rejected" || o.status === stages[0]),
        "A reason is required. Only pending orders may be rejected.",
      );
      for (let i of o.items) {
        const s = await t.get("inventory", i.stockId),
          delta = i.qty * (i.loose ? i.grams : 1);
        s.stock += delta;
        inventory(t, s, o.id, status, delta);
      }
      if (o.payment === "Paid" && o.total) o.payment = "Refund Pending";
      else if (o.method === "Online") o.payment = "Failed";
    } else {
      check(
        stages[stages.indexOf(o.status) + 1] === status,
        "Invalid status change",
      );
      check(o.method !== "Online" || o.payment === "Paid", "Awaiting payment");
      if (status === "Delivered") o.deliveredAt = stamp();
    }
    o.status = status;
    o.timeline.push({ at: o.deliveredAt || stamp(), status, reason });
    queue(t, o);
    t.log("auditLogs", { actor, action: status, order: o.id, reason });
    t.put("payments", {
      ...(await t.get("payments", o.id)),
      id: o.id,
      status: o.payment,
    });
    return t.put("orders", o);
  });
}

export async function adjust(req, res) {
  const action = req.params.action;
  const order = await transaction(async (t) => {
    const o = await t.get("orders", req.params.id);
    check(o && !stopped(o.status), "Order unavailable");
    if (action === "collect") {
      check(
        o.method === "COD" &&
          o.status === "Delivered" &&
          o.payment === "Pending",
        "Collect COD once after delivery",
      );
      o.payment = "Paid";
      o.collectedAt = stamp();
      t.put("payments", {
        ...(await t.get("payments", o.id)),
        id: o.id,
        amount: o.total,
        status: "Paid",
        method: o.method,
      });
      notify(t, o, "COD collected");
    } else {
      const date = z.iso.date().parse(req.body.date);
      check(
        o.status !== "Delivered" &&
          date >= indiaDay() &&
          date !== o.expectedDate,
        "Choose a different date from today onwards.",
      );
      o.expectedDate = date;
      notify(t, o, "Delivery date updated");
    }
    t.log("auditLogs", {
      actor: req.uid,
      action,
      order: o.id,
      expectedDate: o.expectedDate,
    });
    return t.put("orders", o);
  });
  res.json(order);
}
