import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import multer from "multer";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { env, demo, dir, check, transaction, get, list, save } from "./db.js";
import { identify, admin, signed, demoLogin, me } from "./auth.js";
import {
  preview,
  place,
  transition,
  owned,
  address,
  lines,
  id,
  str,
  phone,
} from "./orders.js";
import { resetSessions } from "./auth.js";
import { resetDemo } from "./db.js";
import { adjust } from "./orders.js";
import { catalog, dashboard, update, upload } from "./manage.js";
import { invoice, report } from "./pdf.js";
const app = express(),
  api = express.Router();
if (env.TRUST_PROXY_HOPS) app.set("trust proxy", Number(env.TRUST_PROXY_HOPS));
app.use(
  helmet({
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
    contentSecurityPolicy: {
      directives: {
        "script-src": [
          "'self'",
          "https://checkout.razorpay.com",
          "https://apis.google.com",
        ],
        "frame-src": [
          "'self'",
          "https://*.razorpay.com",
          "https://*.firebaseapp.com",
          "https://accounts.google.com",
        ],
        "connect-src": [
          "'self'",
          "https://*.googleapis.com",
          "https://*.razorpay.com",
          "https://*.firebaseapp.com",
        ],
        "img-src": ["'self'", "data:", "https:", "blob:"],
        "upgrade-insecure-requests": demo ? null : [],
      },
    },
  }),
);
app.use("/api", api);
api.use(
  express.json({
    limit: "256kb",
    verify: (req, res, buf) => {
      req.raw = buf;
    },
  }),
);
const limit = (n) =>
  rateLimit({
    windowMs: 60000,
    limit: n,
    message: { error: "Too many requests. Try again shortly." },
  });
api.use(limit(300), (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
if (demo) api.post("/demo/:action", limit(25), demoLogin);
api.get("/catalog", async (req, res) => res.json(await catalog()));
api.use(identify);
api.get(
  "/me",
  signed,
  (req, res, next) => {
    req.orders = () => list("orders", "uid", req.uid);
    next();
  },
  me,
);
api.put("/me", signed, async (req, res) => {
  const b = z
    .object({
      name: str.optional(),
      addresses: z.array(address).max(20).optional(),
      cart: lines.optional(),
      wish: z.array(id).max(200).optional(),
    })
    .parse(req.body);
  await transaction(async (t) => {
    const uid = req.uid,
      u = await t.get("users", uid);
    if (b.name || b.addresses)
      t.put("users", {
        ...u,
        id: uid,
        name: b.name || u.name,
        addresses: b.addresses || u.addresses || [],
      });
    if (b.cart) t.put("carts", { id: uid, items: b.cart });
    if (b.wish) t.put("wishlists", { id: uid, items: b.wish });
  });
  res.json({ ok: true });
});
api.post("/enquiries", limit(10), async (req, res) => {
  const b = z
    .object({
      kind: z.enum(["wholesale", "contact"]),
      name: str.min(2),
      phone,
      email: z.string().email().or(z.literal("")),
      message: z.string().trim().min(4).max(3000),
      business: str.optional(),
    })
    .parse(req.body);
  await save(b.kind + "Enquiries", { ...b, id: randomUUID(), status: "New" });
  res.json({ ok: true });
});
api.post("/reviews", signed, limit(10), async (req, res) => {
  const b = z
    .object({
      product: id,
      rating: z.number().int().min(1).max(5),
      comment: str.min(4),
    })
    .parse(req.body);
  const orders = await list("orders", "uid", req.uid);
  const o = orders.find(
    (x) =>
      x.status === "Delivered" && x.items.some((i) => i.product === b.product),
  );
  check(
    o,
    "Only verified customers with a delivered order can review this item",
  );
  await save("reviews", {
    ...b,
    id: o.id + "-" + o.items.findIndex((i) => i.product === b.product),
    name: o.customer.name.split(" ")[0],
    approved: false,
  });
  res.json({ ok: true });
});
api.post("/quote", signed, preview);
api.use("/orders", signed);
api.post("/orders", limit(15), place);
api.get("/orders/:id", owned, (req, res) => res.json(req.order));
api.get("/orders/:id/invoice", owned, invoice);
api.post("/orders/:id/cancel", owned, async (req, res) =>
  res.json(
    await transition(
      req.order.id,
      "Cancelled",
      str.min(1).parse(req.body.reason),
      req.uid,
      true,
    ),
  ),
);
api.use("/admin", admin);
api.get("/admin", dashboard);
if (demo)
  api.post("/admin/reset", async (req, res) => {
    check(req.body.confirm === "RESET", "Confirmation required");
    await resetDemo();
    resetSessions();
    res.json({ ok: true });
  });
if (demo)
  api.post("/admin/archive-samples", async (req, res) => {
    await transaction(async (t) => {
      for (const k of ["users", "orders"])
        for (const r of await t.list(k)) {
          if (
            !r.archived &&
            (k === "users"
              ? /^example[012]$/.test(r.id)
              : /^GG-SAMPLE[012]$/.test(r.id))
          ) {
            t.put(k, { ...r, archived: true });
            if (k === "orders" && !["Cancelled", "Rejected"].includes(r.status))
              for (const i of r.items) {
                const s = await t.get("inventory", i.stockId),
                  delta = i.qty * (i.loose ? i.grams : 1);
                t.put("inventory", { ...s, stock: s.stock + delta });
                t.log("inventoryLogs", {
                  stockId: s.id,
                  order: r.id,
                  reason: "Archived demo sample",
                  delta,
                  balance: s.stock + delta,
                });
              }
          }
        }
      t.log("auditLogs", {
        actor: req.uid,
        action: "Archived sample orders and customers",
      });
    });
    res.json({ ok: true });
  });
api.post(
  "/admin/upload",
  multer({ limits: { fileSize: 6000000, files: 10 } }).array("images", 10),
  upload,
);
api.put("/admin/data/:collection", update);
api.post("/admin/orders/:id/status", async (req, res) =>
  res.json(
    await transition(
      req.params.id,
      str.min(1).parse(req.body.status),
      str.parse(req.body.reason || ""),
      req.uid,
    ),
  ),
);
api.post("/admin/orders/:id/:action", (req, res, next) =>
  ["collect", "date"].includes(req.params.action) ? adjust(req, res) : next(),
);
api.post("/admin/orders/:id/refund", owned, async (req, res) => {
  const reference = str.min(3).parse(req.body.reference);
  await transaction(async (t) => {
    const o = await t.get("orders", req.order.id);
    check(o.payment === "Refund Pending", "No pending refund");
    t.put("orders", { ...o, payment: "Refunded" });
    t.put("payments", {
      ...(await t.get("payments", o.id)),
      id: o.id,
      status: "Refunded",
      reference,
    });
    t.log("auditLogs", {
      actor: req.uid,
      order: o.id,
      action: "Refund recorded",
      reference,
    });
  });
  res.json({ ok: true });
});
api.get("/admin/reports", report);
api.use((req, res) => res.status(404).json({ error: "API route not found" }));
if (demo) app.use("/uploads", express.static(dir + "/uploads"));
app.get("/sitemap.xml", async (req, res) => {
  const { products, categories } = await catalog();
  const paths = [
    "/",
    "/about",
    "/contact",
    "/wholesale",
    "/shop",
    ...products.map((p) => "/product/" + p.id),
    ...categories.map((c) => "/shop/" + c.id),
  ];
  res
    .type("xml")
    .send(
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        paths
          .map(
            (p) =>
              "<url><loc>" +
              (env.PUBLIC_URL || "http://127.0.0.1:4000") +
              p +
              "</loc></url>",
          )
          .join("") +
        "</urlset>",
    );
});
app.use(express.static("frontend/dist"));
app.get("/{*path}", (req, res) =>
  res.sendFile("frontend/dist/index.html", { root: process.cwd() }),
);
app.use((err, req, res, next) => {
  const bad = err instanceof z.ZodError || err instanceof multer.MulterError;
  const code = bad ? 400 : err.status || 500;
  if (code >= 500) console.error(err.message);
  res.status(code).json({
    error: bad
      ? err.issues?.map((i) => i.path.join(".") + " " + i.message).join(", ") ||
        err.message
      : code >= 500
        ? "Service unavailable. Try again later."
        : err.message,
  });
});
const port = Number(env.PORT || 4000);
export const server = app.listen(port, demo ? "127.0.0.1" : "0.0.0.0", () =>
  console.log((demo ? "LOCAL DEMO" : "Firebase") + " on port " + port),
);
