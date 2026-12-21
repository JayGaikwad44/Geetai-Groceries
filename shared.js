export const stages = [
  "Pending Confirmation",
  "Confirmed",
  "Processing",
  "Packed",
  "Shipped",
  "Out for Delivery",
  "Delivered",
];
export const stageName = (s) =>
  ({ "Pending Confirmation": "Order Placed", Confirmed: "Order Confirmed" })[
    s
  ] || s;
export const methods = {
  UPI: "UPI",
  Card: "Credit Card / Debit Card",
  COD: "Cash on Delivery",
  Online: "Online",
};
export const dayMs = 86400000;
export function indiaDay(time = Date.now(), offset = 0) {
  return new Date(new Date(time).getTime() + 19800000 + offset * dayMs)
    .toISOString()
    .slice(0, 10);
}
export const fullDate = (day) =>
  day
    ? new Date(day).toLocaleDateString("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "Awaiting estimate";
export const clockTime = (d) =>
  new Date(d).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });
export const rupees = (n) =>
  "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export function zone(zones, pin) {
  let found,
    score = -1;
  for (const z of zones)
    for (const rule of z.pins.split(/[,\s]+/)) {
      const prefix = rule.endsWith("*"),
        match = prefix ? rule.slice(0, -1) : rule;
      if (
        (prefix ? String(pin || "").startsWith(match) : pin === rule) &&
        match.length > score
      ) {
        found = z;
        score = match.length;
      }
    }
  return found?.enabled ? found : null;
}
export function totals(items, z, method) {
  const round = (x) => Math.round(x * 100) / 100;
  const mrp = round(items.reduce((n, l) => n + (l.mrp ?? l.price) * l.qty, 0));
  const subtotal = round(items.reduce((n, l) => n + l.price * l.qty, 0));
  const delivery = !z || (z.free > 0 && subtotal >= z.free) ? 0 : z.charge;
  const codCharge = method === "COD" ? (z?.codCharge ?? 10) : 0;
  return {
    mrp,
    subtotal,
    productDiscount: round(mrp - subtotal),
    delivery,
    codCharge,
    total: round(subtotal + delivery + codCharge),
  };
}
export function arrival(order) {
  if (["Cancelled", "Rejected"].includes(order.status)) return order.status;
  if (order.status === "Delivered")
    return (
      "Delivered on " + fullDate(order.deliveredAt || order.timeline.at(-1).at)
    );
  if (order.status === "Out for Delivery") return "Out for delivery";
  const diff =
    (Date.parse(order.expectedDate) - Date.parse(indiaDay())) / dayMs;
  return diff < 0
    ? "Delivery delayed"
    : diff === 0
      ? "Arriving today"
      : diff === 1
        ? "Arriving tomorrow"
        : "Arriving in " + diff + " days";
}
export const accountChoices = [
  { id: "jay", name: "Jay Gaikwad", email: "jay.geetai.demo@gmail.com" },
  { id: "ananya", name: "Ananya Patil", email: "ananya.shop.demo@gmail.com" },
  { id: "rohan", name: "Rohan Desai", email: "rohan.geetai.demo@gmail.com" },
];
