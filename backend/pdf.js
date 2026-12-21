import { methods, fullDate } from "../shared.js";
import PDFDocument from "pdfkit";
import { get, list, demo } from "./db.js";
import { defaults } from "./sample.js";
const day = (d) =>
  new Date(Date.parse(d) + 19800000).toISOString().slice(0, 10);
export function groupSales(orders, by) {
  const totals = new Map();
  function add(k, n, q) {
    let v = totals.get(k) || { key: k, units: 0, sales: 0 };
    v.units += q;
    v.sales = Math.round(100 * (v.sales + n)) / 100;
    totals.set(k, v);
  }
  for (const o of orders.filter((o) => o.payment === "Paid" && !o.archived)) {
    let date = day(o.createdAt),
      d = new Date(date);
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    if (["Product", "Category"].includes(by)) {
      for (let i of o.items)
        add(
          by === "Product" ? i.name : i.category,
          i.price * i.qty * (1 - (o.discount || 0) / (o.subtotal || 1)),
          i.qty,
        );
    } else
      add(
        by === "Monthly"
          ? date.slice(0, 7)
          : by === "Weekly"
            ? d.toISOString().slice(0, 10)
            : date,
        o.total,
        1,
      );
  }
  return [...totals.values()].sort((a, b) => b.key.localeCompare(a.key));
}
function write(doc, text) {
  const parts = String(text)
    .split(/([\u0900-\u097f]+)/)
    .filter(Boolean);
  parts.forEach((part, i) =>
    doc
      .font(
        /[\u0900-\u097f]/.test(part)
          ? "node_modules/@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-400-normal.woff"
          : "Helvetica",
      )
      .text(part, { continued: i < parts.length - 1 }),
  );
  return doc.font("Helvetica");
}
async function start(res, title) {
  const s = (await get("settings", "shop")) || defaults;
  res.type("pdf");
  const doc = new PDFDocument({ size: "A4", margin: 46 });
  doc.pipe(res);
  doc.fillColor("#165C25").font("Helvetica-Bold").fontSize(21).text(s.name);
  doc
    .moveDown(0.4)
    .fontSize(11)
    .text(
      [
        s.address,
        s.phone,
        s.email,
        s.gst && "GST " + s.gst,
        s.fssai && "FSSAI " + s.fssai,
      ]
        .filter(Boolean)
        .join(" | "),
    );
  doc
    .moveDown()
    .fontSize(16)
    .text((demo ? "DEMO  /  " : "") + title)
    .moveDown()
    .fontSize(11)
    .font("Helvetica")
    .fillColor("#242424");
  return doc;
}
export async function invoice(req, res) {
  const o = req.order,
    c = o.customer,
    doc = await start(res, "Invoice   " + o.id);
  doc
    .text(
      day(o.createdAt) +
        "    |    " +
        o.status +
        "    |    " +
        methods[o.method] +
        "    |    " +
        o.payment,
    )
    .moveDown();
  if (o.expectedDate)
    doc.text("Expected delivery  " + fullDate(o.expectedDate));
  if (o.transactionId) doc.text("Transaction  " + o.transactionId);
  doc.moveDown();
  write(doc, c.name + "    " + c.phone);
  write(
    doc,
    o.pickup
      ? "Store pickup"
      : [c.address, c.landmark, c.city, c.state, c.pin]
          .filter(Boolean)
          .join(", "),
  ).moveDown();
  for (let i of o.items) {
    write(doc, i.name + "  /  " + i.variety + "  /  " + i.grams + "g")
      .text(
        i.qty +
          " x INR " +
          i.price.toFixed(2) +
          "      INR " +
          (i.qty * i.price).toFixed(2),
        { align: "right" },
      )
      .moveDown(0.5);
  }
  const labels = {
    mrp: "Original amount",
    productDiscount: "Product discount",
    subtotal: "Product total",
    delivery: "Delivery charges",
    codCharge: "COD handling charge",
    total: "Total payable",
  };
  for (const [k, label] of Object.entries(labels))
    doc
      .fontSize(k === "total" ? 16 : 12)
      .text(
        label +
          "     " +
          (k === "productDiscount" ? "- " : "") +
          "INR " +
          (o[k] || 0).toFixed(2),
        { align: "right" },
      );
  doc.end();
}
export async function report(req, res) {
  const by = ["Weekly", "Monthly", "Product", "Category"].includes(req.query.by)
    ? req.query.by
    : "Daily";
  const rows = groupSales(await list("orders"), by);
  if (req.query.format === "csv") {
    const escape = (x) =>
      '"' +
      String(x)
        .replace(/^([=+@\-\s])/, "'$1")
        .replaceAll('"', '""') +
      '"';
    return res
      .type("csv")
      .send(
        [
          by + ",Count,Sales (INR)",
          ...rows.map((r) => [escape(r.key), r.units, r.sales].join(",")),
        ].join("\r\n"),
      );
  }
  if (req.query.format === "pdf") {
    const doc = await start(res, by + " sales");
    for (let r of rows)
      doc
        .text(r.key + "     " + r.units + "     INR " + r.sales.toFixed(2))
        .moveDown(0.6);
    return doc.end();
  }
  res.json(rows);
}
