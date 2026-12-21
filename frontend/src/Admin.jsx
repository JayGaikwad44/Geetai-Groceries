import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Tags,
  Users,
  Warehouse,
  Images,
  Truck,
  Handshake,
  ChartColumn,
  Settings,
  MessageCircle,
  Mail,
  Star,
  ListChecks,
  Menu,
  Plus,
  LogOut,
  RefreshCw,
  ArrowLeft,
  History,
  Layers,
  Download,
  ExternalLink,
  Store,
} from "lucide-react";
import {
  api,
  useShop,
  logout,
  money,
  date,
  weight,
  refresh,
  run,
  problem,
  download,
  toast,
} from "./store";
import { Logo, Modal } from "./common";
import { stages, indiaDay, clockTime } from "../../shared";
import { OrderDetails } from "./Tracking";
import { Editor } from "./Editor";
import "./admin.css";
const modules = {
  dashboard: ["Overview", LayoutDashboard],
  orders: ["Orders", ShoppingBag],
  products: ["Products", Package],
  productVariants: ["Variants", Layers],
  categories: ["Categories", Tags],
  inventory: ["Inventory", Warehouse],
  inventoryLogs: ["Stock history", History],
  users: ["Customers", Users],
  banners: ["Banners", Images],

  deliveryZones: ["Delivery", Truck],
  wholesaleEnquiries: ["Wholesale", Handshake],
  contactEnquiries: ["Messages", Mail],
  reviews: ["Reviews", Star],
  notifications: ["Notifications", MessageCircle],
  reports: ["Reports", ChartColumn],
  settings: ["Settings", Settings],
  auditLogs: ["Audit history", ListChecks],
};
const columns = {
  orders: "id customer mobile createdAt total payment status",
  products: "photo name category sub packs enabled",
  categories: "photo name subcategories position enabled",
  productVariants: "sku product variety grams price mrp balance enabled",
  inventory: "packs model stock id",
  inventoryLogs: "createdAt stockId reason delta balance order",
  users: "name email phone purchases total",
  banners: "photo name button link position enabled",
  coupons: "id type value minimum used limit enabled",
  deliveryZones: "name pins days charge minimum free codCharge cod enabled",
  wholesaleEnquiries: "createdAt name phone business status",
  contactEnquiries: "createdAt name phone email status",
  reviews: "name product rating comment approved",
  notifications: "createdAt order status state message",
  auditLogs: "createdAt actor action collection target order",
  reports: "key units sales",
};
const low = (s) => s.stock <= (s.loose ? 1000 : 5);
const names = {
  createdAt: "Date",
  id: "ID",
  photo: "",
  mrp: "MRP",
  sku: "SKU",
  free: "Free above",
  key: "Period / item",
  units: "Count",
  balance: "Balance",
};
const day = (d) =>
  new Date(Date.parse(d) + 19800000).toISOString().slice(0, 10);
function rowsFor(data, k) {
  if (k !== "users") return data[k] || [];
  const map = new Map(
    data.users
      .filter((u) => u.id !== "demo-admin")
      .map((u) => [
        u.id,
        {
          ...u,
          orders: [],
          total: 0,
          purchases: 0,
        },
      ]),
  );
  for (const o of data.orders) {
    const id = o.uid || o.customer.phone;
    const u = map.get(id) || {
      ...o.customer,
      id,
      orders: [],
      total: 0,
      purchases: 0,
    };
    u.orders.push(o);
    u.phone = o.customer.phone;
    u.purchases++;
    if (o.payment === "Paid") u.total += o.total;
    map.set(id, u);
  }
  return [...map.values()];
}
function stockLabel(data, id) {
  const vs = data.productVariants.filter((v) => v.stockId === id),
    p = data.products.find((p) => p.id === vs[0]?.product);
  return p
    ? p.name +
        " · " +
        vs[0].variety +
        " · " +
        (vs[0].loose ? "Loose" : weight(vs[0].grams)) +
        " · " +
        vs.map((v) => v.sku).join(", ")
    : id;
}
function Table({ kind: k, data, rows, open }) {
  const fields = columns[k].split(" ");
  const val = (r, f) => {
    let x = r[f];
    if (k === "orders" && f === "customer") return x.name;
    if (f === "mobile") return r.customer.phone;
    if (f === "photo") return <img src={r.image || r.images[0]} width="44" />;
    if (f === "createdAt") return date(x);
    if (f === "grams") return weight(x);
    if (f === "balance" && k === "productVariants")
      return (
        data.inventory.find((i) => i.id === r.stockId)?.stock +
        (r.loose ? " g" : "")
      );
    if (f === "packs")
      return k === "inventory"
        ? stockLabel(data, r.id)
        : data.productVariants.filter((v) => v.product === r.id && v.enabled)
            .length;
    if (f === "model") return r.loose ? "Loose (g)" : "Packed";
    if (f === "product")
      return data.products.find((p) => p.id === x)?.name || x;
    if (f === "category")
      return data.categories.find((c) => c.id === x)?.name || x;
    if (
      [
        "total",
        "price",
        "mrp",
        "sales",
        "charge",
        "minimum",
        "free",
        "codCharge",
      ].includes(f)
    )
      return money(x);
    if (["status", "payment", "enabled", "approved", "cod"].includes(f))
      return (
        <span
          className={
            "pill " +
            (["Cancelled", "Rejected", "Failed", false].includes(x)
              ? "red"
              : ["Pending Confirmation", "Pending"].includes(x)
                ? "amber"
                : "")
          }
        >
          {typeof x === "boolean" ? (x ? "Yes" : "No") : x}
        </span>
      );
    return x ?? "—";
  };
  return (
    <div className="tablebox">
      <table>
        <thead>
          <tr>
            {fields.map((f) => (
              <th key={f}>{names[f] ?? f}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={r.id || i}
              tabIndex={open ? 0 : undefined}
              onClick={open ? () => open(k, r) : undefined}
              onKeyDown={(e) => {
                if (e.key === "Enter") open?.(k, r);
              }}
            >
              {fields.map((f) => (
                <td key={f}>{val(r, f)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="noRows">No records found</p>}
    </div>
  );
}
function Dashboard({ data: d, go, open }) {
  const orders = d.orders,
    paid = orders.filter((o) => o.payment === "Paid"),
    today = day(new Date().toISOString()),
    count = (s) => orders.filter((o) => o.status === s).length,
    sum = (arr) => arr.reduce((a, o) => a + o.total, 0);
  const stats = {
    "Total revenue": money(sum(paid)),
    "This month": money(
      sum(paid.filter((o) => day(o.createdAt).startsWith(today.slice(0, 7)))),
    ),
    "Total orders": orders.length,
    "Today’s orders": orders.filter((o) => day(o.createdAt) === today).length,
    Pending: count(stages[0]),
    Confirmed: count("Confirmed"),
    Delivered: count("Delivered"),
    Cancelled: count("Cancelled"),
    Customers: rowsFor(d, "users").length,
    Products: d.products.length,
    "Low stock": d.inventory.filter(low).length,
    Rejected: count("Rejected"),
  };
  const days = Array.from(
      {
        length: 7,
      },
      (_, i) => day(new Date(Date.now() - (6 - i) * 86400000).toISOString()),
    ),
    sums = days.map((dt) => sum(paid.filter((o) => day(o.createdAt) === dt))),
    max = Math.max(...sums, 1),
    top = {};
  for (let o of paid)
    for (let i of o.items) top[i.name] = (top[i.name] || 0) + i.qty;
  return (
    <>
      <div className="stats">
        {Object.entries(stats).map(([label, val]) => (
          <button
            key={label}
            onClick={() =>
              go(
                label === "Low stock"
                  ? "inventory"
                  : label === "Products"
                    ? "products"
                    : label === "Customers"
                      ? "users"
                      : typeof val === "string"
                        ? "reports"
                        : "orders",
                label === "Low stock"
                  ? "Low"
                  : label === "Pending"
                    ? stages[0]
                    : stages.includes(label) ||
                        ["Cancelled", "Rejected"].includes(label)
                      ? label
                      : "",
              )
            }
          >
            <span>{label}</span>
            <strong>{val}</strong>
          </button>
        ))}
      </div>
      <div className="adminCharts">
        <div className="panel">
          <h3>Paid sales · Last 7 days</h3>
          <div className="bars">
            {days.map((dt, i) => (
              <div key={i}>
                <small>{sums[i] ? money(sums[i]) : ""}</small>
                <div
                  style={{
                    height: Math.max(3, (sums[i] / max) * 108),
                  }}
                />
                {dt.slice(5)}
              </div>
            ))}
          </div>
        </div>
        <div className="panel stack">
          <h3>Top products</h3>
          {Object.entries(top)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 4)
            .map(([n, v]) => (
              <div key={n} className="between">
                {n}
                <b>{v} sold</b>
              </div>
            ))}
        </div>
      </div>
      <div className="between">
        <h3>Recent orders</h3>
        <button className="link" onClick={() => go("orders")}>
          View all
        </button>
      </div>
      <Table data={d} kind="orders" rows={orders.slice(0, 6)} open={open} />
    </>
  );
}
function AdminOrder({ o, data, load }) {
  const [preview, show] = useState(false);
  if (!o) return <p>This order is unavailable.</p>;
  const next = stages.indexOf(o.status) + 1,
    active = next > 0 && next < stages.length;
  const post = run(async (action, body = {}) => {
    await api.post("/admin/orders/" + o.id + "/" + action, body);
    await load();
    toast("Order updated");
  });
  function status(status) {
    const reason = ["Rejected", "Cancelled"].includes(status)
      ? prompt("Enter the reason for this change")
      : "";
    if (reason === null) return;
    post("status", { status, reason });
  }
  const notices = data.notifications.filter((n) => n.order === o.id);
  return (
    <div className="stack">
      <p>
        {clockTime(o.createdAt)} IST · {o.customer.name} · {o.customer.phone}
      </p>
      <div className="row flex-wrap">
        <b className="tag">{o.status}</b>
        {active && (
          <>
            <button className="btn" onClick={() => status(stages[next])}>
              {
                [
                  "",
                  "Confirm Order",
                  "Start Processing",
                  "Mark as Packed",
                  "Mark as Shipped",
                  "Mark as Out for Delivery",
                  "Mark as Delivered",
                ][next]
              }
            </button>
            {next === 1 && (
              <button
                className="btn outline"
                onClick={() => status("Rejected")}
              >
                Reject Order
              </button>
            )}
            <button className="link danger" onClick={() => status("Cancelled")}>
              Cancel Order
            </button>
          </>
        )}
        {o.method === "COD" &&
          o.payment === "Pending" &&
          o.status === "Delivered" && (
            <button className="btn" onClick={() => post("collect")}>
              Confirm COD Payment Collection
            </button>
          )}
        {o.payment === "Refund Pending" && (
          <button
            className="btn"
            onClick={() => post("refund", { reference: "DEMO-" + o.id })}
          >
            Simulate refund
          </button>
        )}
        <button className="link" onClick={() => show(true)}>
          Preview WhatsApp Notification
        </button>
      </div>
      {active && (
        <form
          className="row flex-wrap dateEdit"
          onSubmit={(e) => {
            e.preventDefault();
            post("date", { date: e.target.expected.value });
          }}
        >
          <input
            aria-label="Expected delivery date"
            type="date"
            name="expected"
            required
            min={indiaDay()}
            defaultValue={o.expectedDate}
          />
          <button className="btn outline">Update Expected Delivery Date</button>
        </form>
      )}
      <OrderDetails o={o} admin />
      <h3>WhatsApp history · Simulated</h3>
      {notices.map((n) => (
        <details className="panel" key={n.id}>
          <summary>
            {n.status} · {clockTime(n.createdAt)} · Simulated
          </summary>
          <p className="pre">{n.message || "Legacy event"}</p>
        </details>
      ))}
      {preview && (
        <Modal close={() => show(false)}>
          <div className="stack">
            <h3>WhatsApp · Simulated</h3>
            <p className="pre hint">
              {notices[0]?.message ||
                "No simulated events yet for this legacy order."}
            </p>
            <small>No message has been sent.</small>
          </div>
        </Modal>
      )}
    </div>
  );
}
function Reports() {
  const [by, setBy] = useState("Daily"),
    [rows, setRows] = useState([]);
  useEffect(() => {
    api
      .get("/admin/reports?by=" + by)
      .then((r) => setRows(r.data))
      .catch(problem);
  }, [by]);
  return (
    <>
      <div className="row">
        <select
          aria-label="Group sales"
          value={by}
          onChange={(e) => setBy(e.target.value)}
        >
          {["Daily", "Weekly", "Monthly", "Product", "Category"].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        {["csv", "pdf"].map((f) => (
          <button
            className="link"
            key={f}
            onClick={run(() =>
              download(
                "/admin/reports?by=" + by + "&format=" + f,
                by + "." + f,
              ),
            )}
          >
            <Download />
            {f.toUpperCase()}
          </button>
        ))}
      </div>
      <p>
        Paid orders by order date in India. Item totals exclude delivery charges
        and include allocated discounts.
      </p>
      <Table kind="reports" rows={rows} />
    </>
  );
}
export default function Admin() {
  const { demo, mock } = useShop(),
    [data, setData] = useState(null),
    [moduleKey, setModuleKey] = useState("dashboard"),
    [selected, setSelected] = useState(null),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState(""),
    [menu, setMenu] = useState(false),
    [item, setItem] = useState(""),
    [error, setError] = useState(""),
    nav = useNavigate();
  const load = async () => {
    const r = await api.get("/admin");
    setData(r.data);
    setError("");
  };
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (!["orders", "notifications", "dashboard"].includes(moduleKey)) return;
    let i = setInterval(() => load().catch(problem), 3000);
    return () => clearInterval(i);
  }, [moduleKey]);
  function go(kind, f = "", prod = "") {
    setModuleKey(kind);
    setQuery("");
    setFilter(f);
    setSelected(null);
    setMenu(false);
    setItem(prod);
    window.scrollTo(0, 0);
  }
  function open(kind, row) {
    setModuleKey(kind);
    setSelected(row);
    window.scrollTo(0, 0);
  }
  async function save(kind, row) {
    const r = await api.put("/admin/data/" + kind, row);
    await Promise.all([load(), refresh()]);
    if ("BroadcastChannel" in window) {
      const channel = new BroadcastChannel("geetai-demo");
      channel.postMessage("catalog");
      channel.close();
    }
    setSelected(null);
    toast("Changes saved");
    if (kind === "products" && !row.id) go("productVariants", "", r.data.id);
  }
  if (!data)
    return error ? (
      <div className="empty">
        <p>{error}</p>
        <button className="btn" onClick={() => location.reload()}>
          Retry
        </button>
      </div>
    ) : (
      <div className="skeleton" />
    );
  const canAdd = [
    "products",
    "productVariants",
    "categories",
    "banners",

    "deliveryZones",
  ].includes(moduleKey);
  const rows = rowsFor(data, moduleKey).filter(
    (r) =>
      (!filter ||
        (moduleKey === "inventory"
          ? low(r)
          : r.status === filter || r.payment === filter)) &&
      (!item || r.product === item) &&
      (
        JSON.stringify(r) +
        (moduleKey === "inventory" ? stockLabel(data, r.id) : "")
      )
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const detail = selected && ["orders", "users"].includes(moduleKey),
    title = modules[moduleKey][0];
  const list = () => (
    <>
      <div className="row adminTools">
        <input
          aria-label="Search records"
          type="search"
          value={query}
          placeholder={"Search " + title.toLowerCase()}
          onChange={(e) => setQuery(e.target.value)}
        />
        {["inventory", "orders"].includes(moduleKey) && (
          <select
            aria-label="Filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All</option>
            {(moduleKey === "inventory"
              ? ["Low"]
              : [
                  ...stages,
                  "Rejected",
                  "Cancelled",
                  "Paid",
                  "Pending",
                  "Failed",
                  "Refund Pending",
                  "Refunded",
                ]
            ).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
        {moduleKey === "productVariants" && (
          <select
            aria-label="Product filter"
            value={item}
            onChange={(e) => setItem(e.target.value)}
          >
            <option value="">All products</option>
            {data.products.map((p) => (
              <option value={p.id} key={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        {canAdd && (
          <button
            className="btn"
            onClick={() =>
              setSelected(
                item
                  ? {
                      product: item,
                    }
                  : {},
              )
            }
          >
            <Plus />
            Add
          </button>
        )}
      </div>
      {moduleKey === "productVariants" && item && !rows.length && (
        <p>
          Add an enabled variant with stock to list this product in the shop.
        </p>
      )}
      <Table
        kind={moduleKey}
        data={data}
        rows={rows}
        open={
          moduleKey === "notifications"
            ? (_, r) =>
                open(
                  "orders",
                  data.orders.find((o) => o.id === r.order),
                )
            : ["auditLogs", "inventoryLogs"].includes(moduleKey)
              ? undefined
              : open
        }
      />
    </>
  );
  return (
    <div className={"admin " + (menu ? "expanded" : "")}>
      <aside>
        <Logo />
        {Object.entries(modules).map(([id, [label, Icon]]) => (
          <button
            key={id}
            className={moduleKey === id ? "selected" : ""}
            onClick={() => go(id)}
          >
            <Icon />
            {label}
          </button>
        ))}
        <button
          onClick={run(async () => {
            await logout();
            location.assign("/");
          })}
        >
          <LogOut />
          Sign out
        </button>
      </aside>
      <main className="stack">
        <div className="between adminHead">
          <div className="row">
            <button aria-label="Admin menu" onClick={() => setMenu(!menu)}>
              <Menu />
            </button>
            <b>Store admin</b>
            {demo && <span className="pill amber">Demo</span>}
          </div>
          <div className="row">
            <button aria-label="Refresh" onClick={run(load)}>
              <RefreshCw size={19} />
            </button>
            <a className="link" href="/">
              <Store /> Store
            </a>
          </div>
        </div>
        <div className="between">
          <h2>{detail ? selected.name || selected.id : title}</h2>
          {detail && (
            <button className="link" onClick={() => setSelected(null)}>
              <ArrowLeft />
              Back
            </button>
          )}
        </div>
        {moduleKey === "dashboard" ? (
          <Dashboard data={data} go={go} open={open} />
        ) : moduleKey === "reports" ? (
          <Reports />
        ) : moduleKey === "settings" ? (
          <div className="panel">
            {demo && (
              <button
                className="btn outline mb-4"
                onClick={run(async () => {
                  if (
                    !confirm(
                      "Reset Demo Data? All customer accounts, orders, stock changes, upload references and store edits in this demo will be replaced with sample data.",
                    )
                  )
                    return;
                  await api.post("/admin/reset", { confirm: "RESET" });
                  new BroadcastChannel("geetai-demo").postMessage("reset");
                  location.reload();
                })}
              >
                Reset Demo Data
              </button>
            )}
            {demo && data.orders.some((o) => o.id.startsWith("GG-SAMPLE")) && (
              <button
                className="link mb-4"
                onClick={run(async () => {
                  if (
                    confirm(
                      "Archive the three built-in demo orders and customer records and release their sample stock?",
                    )
                  ) {
                    await api.post("/admin/archive-samples");
                    await load();
                    await refresh();
                    toast("Sample data archived");
                  }
                })}
              >
                Archive sample orders and customers
              </button>
            )}
            <Editor
              kind={moduleKey}
              row={
                data.settings[0] || {
                  name: "Geetai Groceries",
                  logo: "/logo.svg",
                }
              }
              data={data}
              title={
                mock
                  ? "WhatsApp mock mode · Automatic sending unavailable"
                  : "Store information"
              }
              save={save}
            />
          </div>
        ) : detail ? (
          moduleKey === "orders" ? (
            <AdminOrder
              o={data.orders.find((o) => o.id === selected.id)}
              data={data}
              load={load}
            />
          ) : (
            <>
              <p>
                {selected.email} {selected.phone} · {money(selected.total)} paid
              </p>
              {(selected.addresses || []).map((a, i) => (
                <p key={i}>
                  {a.address}, {a.city} {a.pin}
                </p>
              ))}
              <Table
                kind="orders"
                data={data}
                rows={selected.orders}
                open={open}
              />
            </>
          )
        ) : (
          list()
        )}
        {selected && !detail && (
          <Modal close={() => setSelected(null)}>
            {moduleKey === "products" && selected.id && (
              <button
                className="link mb-4"
                onClick={() => go("productVariants", "", selected.id)}
              >
                Manage variants and stock <ExternalLink />
              </button>
            )}
            <Editor
              kind={moduleKey}
              row={selected}
              data={data}
              title={title}
              save={save}
            />
          </Modal>
        )}
      </main>
    </div>
  );
}
