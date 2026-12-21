import { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Check,
  ChevronRight,
  ChevronDown,
  Trash2,
  Heart,
  ArrowLeft,
  Truck,
  ShoppingCart,
  ShieldCheck,
  MapPin,
  LockKeyhole,
  UserRound,
  PackageCheck,
  ArrowRight,
} from "lucide-react";
import { motion } from "framer-motion";
import {
  useShop,
  api,
  run,
  change,
  findPack,
  update,
  money,
  weight,
  discount,
  refresh,
  profile,
  flush,
  state,
  toast,
  set,
  save,
  logout,
  problem,
  useLang,
} from "./store";
import { SelectPack, Counter, Empty, Pin, Modal } from "./common";
import { Addresses, Recipient } from "./Addresses";
import { Payment } from "./Payment";
import { totals, zone, indiaDay, fullDate } from "../../shared";
export function PriceDetails({ q, compact = false }) {
  const count = q.items.reduce((n, i) => n + i.qty, 0),
    [open, show] = useState(false);
  const mrp =
      q.mrp ?? q.items.reduce((n, i) => n + (i.mrp ?? i.price) * i.qty, 0),
    savings = +(mrp - q.subtotal).toFixed(2);
  return (
    <div
      className={
        "prices " + (compact ? "collapsible " : "") + (open ? "expanded" : "")
      }
    >
      <button
        disabled={!compact}
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        <span>Price details</span>
        {compact && <ChevronDown />}
      </button>
      <div className="priceLines">
        <div>
          Price ({count} {count === 1 ? "item" : "items"})<b>{money(mrp)}</b>
        </div>
        <div>
          Product discount <b className="saving">− {money(savings)}</b>
        </div>
        <div>
          Delivery charges{" "}
          <b className={!q.delivery ? "saving" : ""}>
            {q.delivery ? money(q.delivery) : "Free"}
          </b>
        </div>
        {!!q.codCharge && (
          <div>
            COD handling charge <b>{money(q.codCharge)}</b>
          </div>
        )}
        {q.discount > 0 && (
          <div>
            Previous adjustment<b>− {money(q.discount)}</b>
          </div>
        )}
      </div>
      <div className="grand">
        <strong>Total amount</strong>
        <strong>{money(q.total)}</strong>
      </div>
      {savings > 0 && (
        <div className="saving savedLine">
          <ShieldCheck size={18} />
          You save {money(savings)} on this order
        </div>
      )}
    </div>
  );
}
export function Items({ items }) {
  return (
    <div className="stack">
      {items.map((i, j) => (
        <div className="item" key={j}>
          <img src={i.image} alt={i.name} />
          <div>
            <b>{i.name}</b>
            <p>
              {i.variety} · {weight(i.grams)} · Qty {i.qty}
            </p>
            <small>
              {money(i.price)} each{" "}
              {i.mrp > i.price && (
                <>
                  {" "}
                  · <del>{money(i.mrp)}</del> · {discount(i)}% off
                </>
              )}
            </small>
          </div>
          <b>{money(i.qty * i.price)}</b>
        </div>
      ))}
    </div>
  );
}
export function Steps({ step }) {
  return (
    <ol className="steps">
      {["Login", "Delivery Address", "Order Summary", "Payment", "Success"].map(
        (x, i) => (
          <li
            className={step > i ? "complete" : step === i ? "current" : ""}
            key={x}
            aria-current={step === i ? "step" : undefined}
          >
            <span>{step > i ? <Check size={15} /> : i + 1}</span>
            {x}
          </li>
        ),
      )}
    </ol>
  );
}
function CartProduct({ i, edit, delivery, buy }) {
  const { wish } = useShop(),
    p = i.p,
    v = i.v;
  if (!v)
    return (
      <div className="cartProduct">
        Pack no longer available{" "}
        <button className="link" onClick={() => edit(i, 0)}>
          Remove
        </button>
      </div>
    );
  return (
    <div className="cartProduct">
      <div className="cartImage">
        <Link to={"/product/" + p.id + "?sku=" + v.sku}>
          <img src={i.image} alt={p.name} />
        </Link>
        <Counter
          qty={i.qty}
          max={v.available}
          onChange={(qty) => edit(i, qty)}
        />
      </div>
      <div className="cartInfo">
        <div className="between">
          <Link to={"/product/" + p.id + "?sku=" + v.sku}>{p.name}</Link>
          <strong>{money(v.price * i.qty)}</strong>
        </div>
        <div className="packsPrice">
          {money(v.price)}{" "}
          {v.mrp > v.price && (
            <>
              <del>{money(v.mrp)}</del>
              <span>{discount(v)}% off</span>
            </>
          )}
          <small>each</small>
        </div>
        <SelectPack p={p} v={v} select={(pack) => edit(i, i.qty, pack)} />
        {delivery && (
          <div className="dateLine">
            <Truck />
            {"Delivery by " + fullDate(delivery)}
          </div>
        )}
        {i.qty > v.available && (
          <span className="error">Only {v.available} available</span>
        )}
        {!buy && (
          <div className="cartLinks">
            <button
              onClick={() => {
                if (!wish.includes(p.id)) update("wish", [...wish, p.id]);
                edit(i, 0);
                toast("Saved to wishlist");
              }}
            >
              <Heart />
              Save for Later
            </button>
            <button onClick={() => edit(i, 0)}>
              <Trash2 />
              Remove
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
function Block({ index, title, step, go, summary, children }) {
  const active = index === step,
    done = index < step;
  return (
    <section className={"checkoutBlock " + (active ? "active" : "")}>
      <div className="blockHead">
        <span>{done ? <Check size={17} /> : index + 1}</span>
        <h3>{title}</h3>
        {done && (
          <button className="link" onClick={() => go(index)}>
            {index === 0 ? "Change" : "Edit"}
          </button>
        )}
      </div>
      {done && <div className="blockBody">{summary}</div>}
      {active && <div className="blockBody">{children}</div>}
    </section>
  );
}
export function Cart({ checkout = false }) {
  const { cart, user, products, zones, pin } = useShop(),
    [params, changeParams] = useSearchParams(),
    nav = useNavigate(),
    t = useLang();
  const buy = checkout && params.get("buy"),
    lines = buy
      ? [
          {
            sku: buy,
            qty: Math.max(1, Math.min(99, Number(params.get("qty")) || 1)),
          },
        ]
      : cart;
  const [step, go] = useState(1),
    [address, setAddress] = useState(null),
    [method, setMethod] = useState("UPI"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [checking, checkPin] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    refresh().catch(problem);
  }, []);
  useEffect(() => {
    if (checkout) {
      if (step > 1)
        requestAnimationFrame(() =>
          document
            .querySelector(".checkoutBlock.active")
            ?.scrollIntoView({ block: "start", behavior: "instant" }),
        );
      else window.scrollTo(0, 0);
      setError("");
    }
  }, [step]);
  const deliveryPin =
    address?.pin || pin || user.addresses?.find((a) => a.isDefault)?.pin;
  const rule = zone(zones, deliveryPin),
    delivery = rule ? indiaDay(Date.now(), rule.days) : null;
  const items = lines.map((l) => {
    const [p, v] = findPack(products, l.sku);
    return {
      ...l,
      p,
      v,
      price: v?.price || 0,
      mrp: v?.mrp || 0,
      image: v?.images[0] || p?.images[0],
      name: p?.name,
      grams: v?.grams,
      variety: v?.variety,
    };
  });
  const q = { ...totals(items, rule, step === 3 ? method : "UPI"), items };
  const unavailable = items.some((i) => !i.v || i.qty > i.v.available);
  function edit(i, qty, pack = i.v) {
    setError("");
    if (buy) {
      if (!pack || !qty) {
        nav("/shop");
        return;
      }
      if (qty > pack.available) return toast("Quantity unavailable");
      changeParams({ buy: pack.sku, qty }, { replace: true });
    } else change(pack?.sku || i.sku, qty, i.sku);
  }
  async function submit(fail = false) {
    if (
      lock.current ||
      busy ||
      unavailable ||
      bad ||
      !rule ||
      q.subtotal < rule.minimum
    )
      return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await flush();
      await new Promise((resolve) => setTimeout(resolve, 900));
      if (fail) {
        setError(
          "Simulated payment failed. No money was charged. Retry when ready.",
        );
        return;
      }
      const body = {
        items: lines,
        customer: address,
        method,
        expected: q.total,
        prices: items.map((i) => i.price),
        source: buy ? "buy" : "cart",
      };
      const fingerprint = Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(user.id + JSON.stringify(body)),
          ),
        ),
      ).join("-");
      const keyName = "checkout-" + fingerprint;
      const key = sessionStorage.getItem(keyName) || crypto.randomUUID();
      sessionStorage.setItem(keyName, key);
      const { data } = await api.post("/orders", { ...body, key });
      if (!buy)
        set({
          cart: state().cart.filter(
            (l) => !lines.some((i) => i.sku === l.sku && i.qty === l.qty),
          ),
        });
      nav("/success/" + data.id, { replace: true });
      sessionStorage.removeItem(keyName);
      refresh().catch(problem);
      profile().catch(problem);
    } catch (e) {
      setError(e.response?.data?.error || e.message);
      refresh().catch(problem);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (!lines.length)
    return (
      <Empty
        title={t("Your cart is empty", "कार्ट रिकामे आहे")}
        detail="Explore dry fruits, spices and pantry essentials."
      />
    );
  const cartItems = items.map((i) => (
    <CartProduct key={i.sku} i={i} edit={edit} buy={buy} delivery={delivery} />
  ));
  const bad = !!deliveryPin && !rule;
  const cta = !checkout
    ? "Place Order"
    : step === 2
      ? "Continue to payment"
      : (method === "COD" ? "Place Order " : "Pay ") + money(q.total);
  const next = () => {
    if (!checkout) nav("/checkout");
    else if (step === 2) go(3);
    else submit();
  };
  return (
    <div className="shopping">
      <div className="wrap shopPage">
        {checkout ? (
          <Steps step={step} />
        ) : (
          <div className="between shopTitle">
            <h2>
              My Cart <span>({items.reduce((n, l) => n + l.qty, 0)})</span>
            </h2>
            <Link className="link" to="/shop">
              Continue shopping <ArrowRight />
            </Link>
          </div>
        )}
        <div className="shopColumns">
          <div className="stack">
            {!checkout ? (
              <>
                <div className="deliveryStrip">
                  <MapPin />
                  <div>
                    <b>
                      {deliveryPin
                        ? "Deliver to " + deliveryPin
                        : "Check delivery"}
                    </b>
                    <p>
                      {bad
                        ? "Outside our delivery area"
                        : deliveryPin
                          ? "Delivery by " + fullDate(delivery)
                          : "Enter your PIN for a delivery date"}
                    </p>
                  </div>
                  <button onClick={() => checkPin(true)} className="link">
                    {deliveryPin ? "Change" : "Enter PIN"}
                  </button>
                </div>
                <section className="cartProducts">{cartItems}</section>
                {checking && (
                  <Modal close={() => checkPin(false)}>
                    <Pin close={() => checkPin(false)} />
                  </Modal>
                )}
              </>
            ) : (
              <>
                <Block
                  index={0}
                  step={step}
                  title="Login"
                  go={() => {
                    if (
                      !busy &&
                      confirm(
                        "Sign out to change accounts? Your cart stays with this account.",
                      )
                    )
                      run(async () => {
                        await logout();
                        nav("/");
                      })();
                  }}
                  summary={
                    <span>
                      {user.name} · {user.email || "+91 " + user.phone}
                    </span>
                  }
                />
                <Block
                  index={1}
                  step={step}
                  title="Delivery address"
                  go={(n) => !busy && go(n)}
                  summary={address && <Recipient a={address} />}
                >
                  <Addresses
                    initial={address}
                    onDeliver={(a) => {
                      setAddress(a);
                      setMethod("UPI");
                      go(2);
                    }}
                  />
                </Block>
                <Block
                  index={2}
                  step={step}
                  title="Order summary"
                  go={(n) => !busy && go(n)}
                  summary={<Items items={items} />}
                >
                  <div className="hint">
                    Your order will be delivered by {fullDate(delivery)}
                  </div>
                  {cartItems}
                </Block>
                <Block index={3} step={step} title="Payment" go={go}>
                  <Payment
                    method={method}
                    choose={(m) => {
                      setMethod(m);
                      setError("");
                    }}
                    rule={rule}
                    busy={busy}
                    disabled={
                      unavailable ||
                      bad ||
                      !!(rule && q.subtotal < rule.minimum)
                    }
                    pay={() => submit()}
                    fail={() => submit(true)}
                  />
                  {error && (
                    <div role="alert" className="error">
                      {error}
                    </div>
                  )}
                </Block>
                <Link
                  className="link"
                  to={
                    buy ? "/product/" + items[0].p?.id + "?sku=" + buy : "/cart"
                  }
                >
                  <ArrowLeft /> {buy ? "Return to product" : "Back to cart"}
                </Link>
              </>
            )}
          </div>
          <aside className="checkoutSide">
            <PriceDetails q={q} compact />
            {(!checkout || step >= 2) && (
              <div className="payBar">
                <div>
                  <small>Total payable</small>
                  <strong>{money(q.total)}</strong>
                </div>
                <button
                  className="btn"
                  disabled={
                    busy ||
                    unavailable ||
                    (checkout && (bad || !!(rule && q.subtotal < rule.minimum)))
                  }
                  onClick={next}
                >
                  {busy ? "Processing…" : cta}
                  <ArrowRight />
                </button>
              </div>
            )}
            {rule && q.subtotal < rule.minimum && (
              <p className="error">Minimum order {money(rule.minimum)}</p>
            )}
            <p className="safe">
              <ShieldCheck />
              Demo checkout · No real payments
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
