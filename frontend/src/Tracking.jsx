import { useState, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  Truck,
  Download,
  ArrowRight,
  Printer,
  CalendarDays,
  ShoppingBag,
  RefreshCw,
  Headphones,
} from "lucide-react";
import {
  api,
  profile,
  useShop,
  run,
  problem,
  add,
  findPack,
  refresh,
  money,
  weight,
  download,
  toast,
  state,
} from "./store";
import { PriceDetails, Items, Steps } from "./Checkout";
import { Recipient } from "./Addresses";
import { Logo, Empty } from "./common";
import {
  arrival,
  clockTime,
  fullDate,
  methods,
  stageName,
  stages,
} from "../../shared";
const cancelled = (o) => ["Cancelled", "Rejected"].includes(o.status);
const descriptions = [
  "Your order has been received.",
  "Geetai has accepted your order.",
  "Your items are being prepared.",
  "Your packs are ready for dispatch.",
  "Your order is on its way.",
  "Your order is on the delivery route.",
  "Delivered to your address.",
];
export function History() {
  const { user } = useShop(),
    [filter, F] = useState("All Orders");
  useEffect(() => {
    const load = () => profile().catch(problem);
    load();
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, []);
  const orders = user.orders
    .filter(
      (o) =>
        filter === "All Orders" ||
        (filter === "Cancelled"
          ? cancelled(o)
          : filter === "Delivered"
            ? o.status === "Delivered"
            : !cancelled(o) && o.status !== "Delivered"),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <div className="shopping">
      <div className="wrap shopPage historyPage">
        <h2>My Orders</h2>
        <div className="chips">
          {["All Orders", "Active Orders", "Delivered", "Cancelled"].map(
            (x) => (
              <button
                key={x}
                className={x === filter ? "chosen" : ""}
                onClick={() => F(x)}
              >
                {x}
              </button>
            ),
          )}
        </div>
        <div className="stack">
          {orders.map((o) => (
            <section key={o.id} className="panel historyCard">
              <div className="between flex-wrap">
                <span>
                  <b>{o.id}</b> · {clockTime(o.createdAt)}
                </span>
                <b className="tag">{o.status}</b>
              </div>
              <Items items={o.items} />
              <div className="between flex-wrap">
                <div>
                  <b>
                    {money(o.total)} · {o.payment}
                  </b>
                  <p>
                    {o.deliveredAt || cancelled(o)
                      ? arrival(o)
                      : "Expected " + fullDate(o.expectedDate)}
                  </p>
                </div>
                <div className="row flex-wrap">
                  <Link className="btn outline" to={"/orders/" + o.id}>
                    View Details
                  </Link>
                  <Link className="btn" to={"/track/" + o.id}>
                    Track Order
                  </Link>
                </div>
              </div>
            </section>
          ))}
          {!orders.length && (
            <Empty
              title="No orders here yet"
              detail="Your orders will appear here after checkout."
            />
          )}
        </div>
      </div>
    </div>
  );
}
function Timeline({ o }) {
  const closed = cancelled(o),
    steps = closed ? o.timeline.map((t) => t.status) : stages;
  return (
    <div className="panel">
      <h3>Order timeline</h3>
      <ol className="trackingSteps">
        {steps.map((s, i) => {
          const event = o.timeline.find((x) => x.status === s),
            current = s === o.status;
          return (
            <li
              key={s}
              aria-current={current ? "step" : undefined}
              className={
                (event ? "done " : "") +
                (current && !o.deliveredAt ? "now " : "") +
                (current && closed ? "cancelled" : "")
              }
            >
              <span>{event && <Check size={16} />}</span>
              <div>
                <b>{stageName(s)}</b>
                {event && (
                  <>
                    <p>{event.reason || descriptions[stages.indexOf(s)]}</p>
                    <small>{clockTime(event.at)} IST</small>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
export function OrderDetails({ o, admin = false, showTimeline = true }) {
  const print = (print) =>
    run(() =>
      download("/orders/" + o.id + "/invoice", o.id + ".pdf", {}, print),
    );
  return (
    <div className="stack">
      <div className="deliveryDate">
        <CalendarDays />
        <div>
          <small>
            {o.deliveredAt
              ? "Delivered"
              : cancelled(o)
                ? "Order closed"
                : "Expected Delivery"}
          </small>
          <h3>
            {o.deliveredAt
              ? clockTime(o.deliveredAt) + " IST"
              : cancelled(o)
                ? o.status
                : fullDate(o.expectedDate)}
          </h3>
          <b>{cancelled(o) ? o.timeline.at(-1).reason : arrival(o)}</b>
        </div>
      </div>
      <div className="orderGrid">
        <div className="stack">
          {showTimeline && <Timeline o={o} />}
          <div className="panel stack">
            <h3>Order summary</h3>
            <Items items={o.items} />
          </div>
          <div className="panel stack">
            <h3>Delivery address</h3>
            <Recipient a={o.customer} />
          </div>
        </div>
        <aside className="stack">
          <PriceDetails q={o} />
          <div className="panel stack paymentSummary">
            <h3>Payment · {o.payment}</h3>
            <p>{methods[o.method]}</p>
            {o.transactionId && <small>{o.transactionId}</small>}
            {o.collectedAt && (
              <small>Collected {clockTime(o.collectedAt)}</small>
            )}
            <button className="link" onClick={print(false)}>
              <Download />
              Download Invoice
            </button>
            {admin && (
              <button className="link" onClick={print(true)}>
                <Printer />
                Print Invoice
              </button>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
export function Order({ success, details }) {
  const { id } = useParams(),
    [o, O] = useState(null),
    [error, E] = useState(""),
    nav = useNavigate();
  const load = async () => {
    O((await api.get("/orders/" + id)).data);
    E("");
  };
  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const r = await api.get("/orders/" + id);
        if (active) {
          O(r.data);
          E("");
        }
      } catch (e) {
        if (active) E(e.response?.data?.error || e.message);
      }
    };
    poll();
    const timer = setInterval(poll, 2500);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [id]);
  if (!o)
    return error ? <Empty title={error} /> : <div className="wrap skeleton" />;
  const cancel = run(async () => {
    const reason = prompt("Why would you like to cancel this order?");
    if (!reason?.trim()) return;
    await api.post("/orders/" + id + "/cancel", { reason });
    await load();
    await refresh();
    toast("Order cancelled");
  });
  const reorder = run(async () => {
    await refresh();
    let missing = 0;
    for (const i of o.items) {
      const [, v] = findPack(state().products, i.sku);
      if (!v || !add(v, i.qty)) missing++;
    }
    if (missing) toast("Some packs are unavailable");
    nav("/cart");
  });
  return (
    <div className="shopping">
      <div className="wrap shopPage stack orderPage">
        {success ? (
          <>
            <Steps step={4} />
            <div className="panel center celebration">
              <Logo />
              <motion.div initial={{ scale: 0.5 }} animate={{ scale: 1 }}>
                <CheckCircle2 size={55} />
              </motion.div>
              <h2>Order Placed Successfully</h2>
              <p>Thank you, {o.customer.name}. Your order is with Geetai.</p>
              <div className="row flex-wrap">
                <Link className="btn" to={"/track/" + id}>
                  Track Order <ArrowRight />
                </Link>
                <Link className="btn outline" to={"/orders/" + id}>
                  View Order Details
                </Link>
                <Link className="link" to="/shop">
                  Continue Shopping
                </Link>
              </div>
            </div>
          </>
        ) : (
          <div className="between flex-wrap">
            <h2>{details ? "Order Details" : "Track Order"}</h2>
            <Link className="link" to="/orders">
              My Orders <ArrowRight />
            </Link>
          </div>
        )}
        <div className="between flex-wrap">
          <div>
            <b>{id}</b>
            <p>{clockTime(o.createdAt)} IST</p>
          </div>
          <b className="tag">{o.status}</b>
        </div>
        <OrderDetails o={o} showTimeline={!success && !details} />
        {!success && (
          <div className="row flex-wrap">
            <Link className="btn" to={(details ? "/track/" : "/orders/") + id}>
              {details ? "Track Order" : "View Details"}
            </Link>
            <button className="btn outline" onClick={reorder}>
              <RefreshCw />
              Reorder
            </button>
            <Link className="link" to="/contact">
              <Headphones />
              Contact support
            </Link>
            {stages.slice(0, 4).includes(o.status) && (
              <button className="link danger" onClick={cancel}>
                Cancel order
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
