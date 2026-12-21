import { randomUUID } from "node:crypto";
import { z } from "zod";
import sharp from "sharp";
import { list, get, check, transaction, demo, bucket, dir, env } from "./db.js";
import { id, str, online } from "./orders.js";
import { defaults } from "./sample.js";

const safe = str.regex(/^(?:https:\/\/[^\s]+|\/(?!\/)[^\\\s]*)$/),
  pic = safe,
  external = str.url().startsWith("https://").or(z.literal("")),
  text = z.string().max(5000),
  name = str.min(1),
  flag = z.boolean().default(false),
  num = z.number().nonnegative().max(100000000),
  integer = num.int(),
  position = integer.default(0),
  enabled = z.boolean().default(true),
  images = z.array(pic).max(10);
const schemas = {
  categories: z.object({
    name,
    mr: str.optional(),
    subcategories: str.default(""),
    position,
    image: pic,
    enabled,
  }),
  products: z.object({
    name,
    mr: str.optional(),
    category: id,
    sub: str.optional(),
    images: images.min(1),
    description: text.optional(),
    aliases: text.optional(),
    ingredients: text.optional(),
    nutrition: text.optional(),
    storage: text.optional(),
    shelf: str.optional(),
    allergens: text.optional(),
    position,
    enabled,
    best: flag,
    featured: flag,
  }),
  productVariants: z
    .object({
      product: id,
      sku: id,
      variety: name,
      grams: integer.positive(),
      mrp: num.positive(),
      price: num.positive(),
      images: images.default([]),
      loose: flag,
      enabled,
      position,
    })
    .refine((x) => x.price <= x.mrp, "Selling price exceeds MRP"),
  inventory: z.object({ stock: integer, previous: integer, reason: name }),
  banners: z.object({
    name,
    subtitle: str,
    link: safe,
    button: name,
    image: pic,
    position,
    enabled,
    offer: flag,
    start: str.optional(),
    end: str.optional(),
  }),
  coupons: z
    .object({
      type: z.enum(["Percent", "Fixed", "Free delivery"]),
      value: num,
      minimum: num,
      product: str.optional(),
      limit: integer,
      expiry: str.optional(),
      enabled,
    })
    .refine(
      (x) => x.type !== "Percent" || x.value <= 100,
      "Invalid percentage",
    ),
  deliveryZones: z.object({
    name: str.optional(),
    pins: name.regex(
      /^(?:\*|[1-9](?:\d{5}|\d{1,4}\*))(?:[,\s]+[1-9](?:\d{5}|\d{1,4}\*))*$/,
    ),
    charge: num,
    minimum: num,
    free: num,
    state: str.optional(),
    days: integer.min(1).max(365),
    codCharge: num.default(10),
    cod: z.boolean().default(true),
    enabled,
  }),
  settings: z.object({
    ...Object.fromEntries(
      Object.keys(defaults).map((k) => [k, text.optional()]),
    ),
    name,
    logo: pic,
    pickup: flag,
    notifications: flag,
    facebook: external.optional(),
    instagram: external.optional(),
    maps: external.optional(),
  }),
  reviews: z.object({ approved: flag }),
  wholesaleEnquiries: z.object({ status: name, notes: text.optional() }),
  contactEnquiries: z.object({ status: name, notes: text.optional() }),
};
export async function update(req, res) {
  const k = req.params.collection;
  check(Object.hasOwn(schemas, k), "Unsupported collection");
  let row = schemas[k].parse(req.body),
    key = id.parse(
      k === "settings"
        ? "shop"
        : k === "productVariants"
          ? row.sku
          : req.body.id || randomUUID(),
    );
  if (k === "coupons") key = key.toUpperCase();
  const result = await transaction(async (t) => {
    let old = await t.get(k, key);
    if (
      [
        "inventory",
        "reviews",
        "wholesaleEnquiries",
        "contactEnquiries",
      ].includes(k)
    )
      check(old, "Record missing");
    if (k === "products")
      check(await t.get("categories", row.category), "Select a category");
    if (k === "productVariants") {
      check(
        !old || req.body.id === old.id,
        "This SKU is already in use. Edit its existing row or choose another SKU.",
      );
      check(await t.get("products", row.product), "Product missing");
      check(
        !old || (old.product === row.product && old.loose === row.loose),
        "Use a new SKU for another product or stock model",
      );
      const others = await t.list(k, "product", row.product);
      check(
        !others.some(
          (x) =>
            x.id !== key && x.grams === row.grams && x.variety === row.variety,
        ),
        "Duplicate variety and weight",
      );
      const group = others.find(
        (x) => x.loose && x.variety === row.variety && x.id !== key,
      );
      if (old?.loose)
        check(
          old.variety === row.variety,
          "Use a new SKU to change a loose variety",
        );
      const stockId =
        old?.stockId || (row.loose && group?.stockId) || randomUUID();
      row = { ...row, stockId };
      if (!(await t.get("inventory", stockId))) {
        const stock = integer.parse(req.body.stock ?? 0);
        t.put("inventory", { id: stockId, stock, loose: row.loose });
        t.log("inventoryLogs", {
          stockId,
          reason: "Initial",
          balance: stock,
          delta: stock,
        });
      }
    }
    if (k === "inventory") {
      check(
        old.stock === row.previous,
        "Stock changed. Refresh and retry.",
        409,
      );
      t.log("inventoryLogs", {
        stockId: key,
        delta: row.stock - old.stock,
        balance: row.stock,
        actor: req.uid,
        reason: row.reason,
      });
      row = { stock: row.stock };
    }
    if (k === "coupons") row.used = old?.used || 0;
    if (k === "settings") delete row.id;
    t.log("auditLogs", {
      actor: req.uid,
      action: old ? "Updated" : "Created",
      collection: k,
      target: key,
    });
    return t.put(k, { ...old, ...row, id: key });
  });
  res.json(result);
}
export async function upload(req, res) {
  check(req.files?.length, "Select JPEG, PNG or WebP files");
  const urls = [];
  for (let f of req.files) {
    const img = sharp(f.buffer, { limitInputPixels: 24e6 });
    const meta = await img.metadata().catch(() => ({}));
    check(["jpeg", "png", "webp"].includes(meta.format), "Invalid image");
    const bytes = await img
      .rotate()
      .resize({
        width: 2200,
        height: 2200,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 88 })
      .toBuffer();
    const file = randomUUID() + ".webp";
    if (demo) {
      const fs = await import("node:fs/promises");
      await fs.writeFile(dir + "/uploads/" + file, bytes);
      urls.push("/uploads/" + file);
    } else {
      const token = randomUUID(),
        path = "catalog/" + file;
      await bucket.file(path).save(bytes, {
        metadata: {
          contentType: "image/webp",
          metadata: { firebaseStorageDownloadTokens: token },
        },
      });
      urls.push(
        "https://firebasestorage.googleapis.com/v0/b/" +
          bucket.name +
          "/o/" +
          encodeURIComponent(path) +
          "?alt=media&token=" +
          token,
      );
    }
  }
  res.json(urls);
}
const order = (a, b) => (a.position || 0) - (b.position || 0);
export async function catalog() {
  const [
    settings,
    categories,
    products,
    variants,
    inventory,
    banners,
    reviews,
    zones,
  ] = await Promise.all([
    get("settings", "shop"),
    ...[
      "categories",
      "products",
      "productVariants",
      "inventory",
      "banners",
      "reviews",
      "deliveryZones",
    ].map((k) => list(k)),
  ]);
  const visible = categories.filter((c) => c.enabled).sort(order);
  const stock = new Map(inventory.map((s) => [s.id, s.stock]));
  const live = products
    .filter((p) => p.enabled && visible.some((c) => c.id === p.category))
    .sort(order)
    .map((p) => {
      let ratings = reviews
        .filter((r) => r.approved && r.product === p.id)
        .map(({ name, rating, comment }) => ({ name, rating, comment }));
      let packs = variants
        .filter((v) => v.product === p.id && v.enabled)
        .sort(order)
        .map((v) => ({
          ...v,
          gramsAvailable: v.loose ? stock.get(v.stockId) || 0 : null,
          available: Math.floor(
            (stock.get(v.stockId) || 0) / (v.loose ? v.grams : 1),
          ),
        }));
      return {
        ...p,
        variants: packs,
        reviews: ratings,
        rating:
          ratings.reduce((s, r) => s + r.rating, 0) / (ratings.length || 1),
      };
    })
    .filter((p) => p.variants.length);
  return {
    settings: settings || defaults,
    categories: visible,
    products: live,
    banners: banners
      .filter(
        (b) =>
          b.enabled &&
          (!b.start || Date.parse(b.start + "T00:00:00+05:30") <= Date.now()) &&
          (!b.end || Date.parse(b.end + "T23:59:59+05:30") >= Date.now()),
      )
      .sort(order),
    zones,
    demo,
    online: online(),
    mock: true,
    firebase: demo
      ? null
      : {
          apiKey: env.FIREBASE_API_KEY,
          authDomain: env.FIREBASE_AUTH_DOMAIN,
          projectId: env.FIREBASE_PROJECT_ID,
          appId: env.FIREBASE_APP_ID,
        },
  };
}
export async function dashboard(req, res) {
  const keys = [
    ...Object.keys(schemas),
    "users",
    "orders",
    "notifications",
    "payments",
    "inventoryLogs",
    "auditLogs",
  ];
  let out = {};
  await Promise.all(
    keys.map(
      async (k) =>
        (out[k] = (await list(k))
          .filter((row) => !row.archived)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
    ),
  );
  res.json(out);
}
