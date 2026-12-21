import { transaction, demo } from "./db.js";
import { sample, defaults } from "./sample.js";
const data = sample();
const collections = demo
  ? Object.keys(data)
  : [
      "settings",
      "categories",
      "products",
      "productVariants",
      "inventory",
      "banners",
    ];
if (!demo) data.settings.shop = defaults;
for (let k of collections) {
  const docs = Object.values(data[k]);
  for (let i = 0; i < docs.length; i += 100)
    await transaction(async (t) => {
      for (let row of docs.slice(i, i + 100))
        if (!(await t.get(k, row.id)))
          t.put(
            k,
            !demo && ["products", "banners"].includes(k)
              ? { ...row, enabled: false }
              : row,
          );
    });
}
console.log(
  "Missing records seeded in " +
    (demo ? "demo" : "Firebase with disabled sample products and banners"),
);
