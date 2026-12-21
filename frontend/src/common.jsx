import { indiaDay, fullDate } from "../../shared";
import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import {
  X,
  Heart,
  MapPin,
  ChevronRight,
  Minus,
  Plus,
  Leaf,
  ArrowRight,
} from "lucide-react";
import {
  favorite,
  useShop,
  useLang,
  set,
  zone,
  save,
  money,
  weight,
  toast,
} from "./store";
export function Logo({ className = "" }) {
  const { name, logo } = useShop((s) => s.settings);
  return (
    <Link
      reloadDocument={location.pathname.startsWith("/admin")}
      className={"logo " + className}
      to="/"
    >
      <img src={logo} alt={name} />
    </Link>
  );
}
export function Modal({ children, close }) {
  const ref = useRef();
  useEffect(() => {
    let d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modal">
        <button className="close icon" aria-label="Close" onClick={close}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
export function Heading({ children }) {
  return (
    <h2 className="heading">
      <span />
      <Leaf />
      {children}
      <Leaf />
      <span />
    </h2>
  );
}
export function Empty({ title, detail }) {
  let t = useLang();
  return (
    <div className="empty">
      <Leaf size={44} />
      <h2>{title}</h2>
      <p>{detail}</p>
      <Link to="/shop" className="btn">
        {t("Continue shopping", "खरेदी सुरू ठेवा")} <ArrowRight />
      </Link>
    </div>
  );
}
export function HeartButton({ id }) {
  let on = useShop((s) => s.wish.includes(id));
  return (
    <button
      className="icon heart"
      aria-label="Wishlist"
      aria-pressed={on}
      onClick={() => favorite(id)}
    >
      <Heart fill={on ? "currentColor" : "none"} />
    </button>
  );
}
export function Counter({ qty, max, onChange, min = 1 }) {
  return (
    <div className="counter">
      <button
        aria-label="Decrease"
        disabled={qty <= min}
        onClick={() => onChange(qty - 1)}
      >
        <Minus />
      </button>
      <b>{qty}</b>
      <button
        aria-label="Increase"
        disabled={qty >= Math.min(99, max)}
        onClick={() => onChange(qty + 1)}
      >
        <Plus />
      </button>
    </div>
  );
}
export function Pin({ close }) {
  let { zones, pin } = useShop(),
    [value, setValue] = useState(pin),
    [info, setInfo] = useState(""),
    t = useLang();
  return (
    <div className="stack">
      <h3>
        <MapPin />
        {t("Check delivery", "वितरण तपासा")}
      </h3>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          const z = zone(zones, value);
          if (!z) return setInfo("Outside our delivery area");
          set({
            pin: value,
          });
          save("pin", value);
          setInfo(
            fullDate(indiaDay(Date.now(), z.days)) +
              " • " +
              money(z.charge) +
              (z.free ? " • Free above " + money(z.free) : ""),
          );
          toast(t("Delivery PIN saved", "पिन जतन केला"));
        }}
      >
        <input
          aria-label="Delivery PIN"
          placeholder="Enter PIN code"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          pattern="[1-9][0-9]{5}"
          inputMode="numeric"
          maxLength="6"
          required
        />
        <button className="btn">{t("Check", "तपासा")}</button>
      </form>
      {info && <p>{info}</p>}
      {close && info && (
        <button className="link" onClick={close}>
          Done <ChevronRight />
        </button>
      )}
    </div>
  );
}
export function Price({ v }) {
  return (
    <div className="price">
      {money(v.price)}
      {v.mrp > v.price && <del>{money(v.mrp)}</del>}
    </div>
  );
}
export function SelectPack({ p, v, select }) {
  let varieties = [...new Set(p.variants.map((x) => x.variety))],
    packs = p.variants
      .filter((x) => x.variety === v.variety)
      .sort((a, b) => a.grams - b.grams);
  return (
    <div className="packs">
      <select
        aria-label="Variety"
        value={v.variety}
        onChange={(e) => {
          let vs = p.variants.filter((x) => x.variety === e.target.value);
          select(vs.find((x) => x.grams === v.grams) || vs[0]);
        }}
      >
        {varieties.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
      <select
        aria-label="Weight"
        value={v.sku}
        onChange={(e) => select(packs.find((x) => x.sku === e.target.value))}
      >
        {packs.map((x) => (
          <option value={x.sku} key={x.sku}>
            {weight(x.grams)}
          </option>
        ))}
      </select>
    </div>
  );
}
export function Field({ label, ...props }) {
  return (
    <label className="field">
      {label}
      {props.type === "textarea" ? (
        <textarea {...props} />
      ) : (
        <input {...props} />
      )}
    </label>
  );
}
