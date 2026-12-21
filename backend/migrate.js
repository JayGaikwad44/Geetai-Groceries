import { indiaDay, zone, totals } from "../shared.js";
const cities = [
  ["Sangli", "416416,416415,416414,416425,4164*", 1],
  ["Miraj", "416410,416411,416412,416413", 1],
  ["Kolhapur", "4160*,416122", 2],
  ["Pune", "411*,412*", 3],
  ["Mumbai", "400*", 4],
  ["Bengaluru", "560*", 5],
];
// The upgrade runs once, preserving order snapshots, edited stock, users and custom rules.
export function upgrade(data) {
  if (data.version >= 2) return data;
  const base = data.deliveryZones.india;
  const defaults = {
    charge: base?.charge ?? 59,
    free: base?.free ?? 999,
    minimum: base?.minimum ?? 0,
    cod: true,
    codCharge: 10,
  };
  for (const z of Object.values(data.deliveryZones))
    Object.assign(z, {
      days: 5,
      cod: true,
      codCharge: 10,
      name: z.name || "Other locations",
    });
  for (const [name, pins, days] of cities) {
    const id = "zone-" + name.toLowerCase();
    data.deliveryZones[id] ??= {
      id,
      name,
      state: name === "Bengaluru" ? "Karnataka" : "Maharashtra",
      createdAt: new Date().toISOString(),
      ...defaults,
      pins,
      days,
      enabled: true,
    };
  }
  for (const o of Object.values(data.orders)) {
    const z = zone(Object.values(data.deliveryZones), o.customer.pin);
    o.expectedDate = indiaDay(o.createdAt, z?.days ?? 5);
    if (o.status === "Delivered") o.deliveredAt = o.timeline.at(-1).at;
    const q = totals(o.items, z);
    o.mrp = q.mrp;
    o.productDiscount = q.productDiscount;
    o.codCharge = 0;
  }
  if (data.banners?.offer?.subtitle?.includes("GEETAI10"))
    data.banners.offer.subtitle =
      "Discover everyday savings on selected packs.";
  data.version = 2;
  return data;
}
