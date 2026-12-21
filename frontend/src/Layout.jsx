import { CustomerMenu } from "./Auth";
import { useState, useEffect } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Heart,
  ShoppingCart,
  UserRound,
  Search,
  MapPin,
  ChevronDown,
  Truck,
  Globe2,
  ShieldUser,
  PackageCheck,
  House,
  LayoutGrid,
  Menu,
  Phone,
  Mail,
  Clock,
} from "lucide-react";
import { useShop, useLang, save, set, search, money } from "./store";
import { Logo, Modal, Pin } from "./common";
export function Intro() {
  const logo = useShop((s) => s.settings.logo);
  const [box, setBox] = useState(null);
  useEffect(() => {
    if (
      sessionStorage.intro ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    sessionStorage.intro = "1";
    setBox(document.querySelector("header .logo img")?.getBoundingClientRect());
    let timer = setTimeout(() => setBox(null), 1050);
    return () => clearTimeout(timer);
  }, []);
  return box ? (
    <motion.div
      className="intro"
      animate={{
        opacity: [1, 1, 0],
      }}
      transition={{
        duration: 1,
        times: [0, 0.85, 1],
      }}
    >
      <motion.img
        src={logo}
        animate={{
          opacity: [0, 1, 1, 1],
          scale: [0.86, 1, 1, box.height / 190],
          x: [0, 0, 0, box.left + box.width / 2 - innerWidth / 2],
          y: [0, 0, 0, box.top + box.height / 2 - innerHeight / 2],
        }}
        transition={{
          duration: 1,
          times: [0, 0.35, 0.55, 1],
        }}
      />
    </motion.div>
  ) : null;
}
function SearchBox() {
  const t = useLang(),
    [query, setQuery] = useState(""),
    [open, setOpen] = useState(false),
    nav = useNavigate(),
    { products } = useShop(),
    hits = products.filter((p) => search(p, query)).slice(0, 5);
  function close() {
    setOpen(false);
    setQuery("");
    document.activeElement?.blur();
  }
  return (
    <form
      className="search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        nav("/shop?q=" + encodeURIComponent(query));
        close();
      }}
    >
      <input
        id="search"
        type="search"
        autoComplete="off"
        aria-label="Search products"
        placeholder={t(
          "Search for dry fruits, spices, pulses...",
          "सुकामेवा, मसाले, डाळी शोधा...",
        )}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
      />
      <button aria-label="Search">
        <Search size={22} />
      </button>
      {open && query && (
        <div className="suggest">
          {hits.map((p) => (
            <Link key={p.id} to={"/product/" + p.id} onClick={close}>
              <img src={p.images[0]} />
              {t(p.name, p.mr)}
              <b>{money(p.variants[0].price)}</b>
            </Link>
          ))}
          {!hits.length && (
            <p>{t("No products found", "उत्पादने सापडली नाहीत")}</p>
          )}
        </div>
      )}
    </form>
  );
}
function Categories({ close }) {
  const { categories } = useShop(),
    t = useLang();
  return (
    <div className="stack">
      <h2>{t("Categories", "विभाग")}</h2>
      {categories.map((c) => (
        <Link className="row" key={c.id} to={"/shop/" + c.id} onClick={close}>
          <img width="44" src={c.image} />
          {t(c.name, c.mr)}
        </Link>
      ))}
      <Link to="/shop" onClick={close} className="btn">
        All products
      </Link>
      <Link to="/wholesale" onClick={close}>
        Wholesale
      </Link>
      <Link reloadDocument to="/admin/login" onClick={close}>
        Admin Login
      </Link>
    </div>
  );
}
export function Header() {
  const { cart, wish, user, pin, settings: s, categories, mr } = useShop(),
    t = useLang(),
    [modal, setModal] = useState(""),
    qty = cart.reduce((a, l) => a + l.qty, 0);
  const count = (n) => (n ? <small className="badge">{n}</small> : null);
  const close = () => setModal("");
  let links = [
    ["/", t("Home", "मुख्यपृष्ठ")],
    ...categories
      .slice()
      .sort((a, b) => a.position - b.position)
      .filter((c) => c.id !== "seeds")
      .map((c) => ["/shop/" + c.id, t(c.name, c.mr), c.subcategories]),
    ["/wholesale", t("Wholesale", "घाऊक")],
    ["/about", t("About Us", "आमच्याबद्दल")],
    ["/contact", t("Contact Us", "संपर्क")],
  ];
  return (
    <>
      <div className="topbar">
        <div className="wrap">
          <span>
            <Truck />
            {s.announcement === "Free delivery on orders above ₹999"
              ? t(s.announcement, "₹९९९ वरील ऑर्डरवर मोफत वितरण")
              : s.announcement}
          </span>
          <div>
            <Link to="/track">
              <PackageCheck />
              {t("Track Order", "ऑर्डर तपासा")}
            </Link>
            <a href="/admin/login">
              <ShieldUser />
              Admin Login
            </a>
            <button
              onClick={() => {
                save("mr", !mr);
                set({
                  mr: !mr,
                });
              }}
            >
              <Globe2 />
              {mr ? "English" : "मराठी"}
            </button>
          </div>
        </div>
      </div>
      <header>
        <div className="wrap mast">
          <button
            aria-label="Open menu"
            className="mobile"
            onClick={() => setModal("categories")}
          >
            <Menu />
          </button>
          <Logo />
          <SearchBox />
          <button className="deliver" onClick={() => setModal("pin")}>
            <MapPin />
            <span>
              {t("Deliver to", "वितरण")}
              <strong>
                {pin || t("Select PIN", "पिन निवडा")} <ChevronDown />
              </strong>
            </span>
          </button>
          <div className="actions">
            <CustomerMenu />
            <Link aria-label="Wishlist" to="/wishlist">
              <Heart />
              {count(wish.length)}
              <span>{t("Wishlist", "आवडी")}</span>
            </Link>
            <Link aria-label="Cart" to="/cart">
              <ShoppingCart />
              {count(qty)}
              <span>{t("Cart", "कार्ट")}</span>
            </Link>
          </div>
        </div>
        <nav>
          <div className="wrap">
            {links.map(([url, label, sub]) => (
              <div key={url}>
                <NavLink to={url}>
                  {label}
                  {sub && <ChevronDown />}
                </NavLink>
                {sub && (
                  <div className="dropdown">
                    {sub.split(",").map((g) => (
                      <Link
                        key={g}
                        to={url + "?sub=" + encodeURIComponent(g.trim())}
                      >
                        {g}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </nav>
      </header>
      <div className="bottom">
        <NavLink to="/">
          <House />
          {t("Home", "मुख्यपृष्ठ")}
        </NavLink>
        <button onClick={() => setModal("categories")}>
          <LayoutGrid />
          {t("Categories", "विभाग")}
        </button>
        <button onClick={() => document.querySelector("#search").focus()}>
          <Search />
          {t("Search", "शोधा")}
        </button>
        <NavLink to="/cart">
          <ShoppingCart />
          {count(qty)}
          {t("Cart", "कार्ट")}
        </NavLink>
        <CustomerMenu mobile />
      </div>
      {modal && (
        <Modal close={close}>
          {modal === "pin" ? (
            <Pin close={close} />
          ) : (
            <Categories close={close} />
          )}
        </Modal>
      )}
    </>
  );
}
export function Footer() {
  const t = useLang();
  const { settings: s, categories, demo } = useShop();
  return (
    <footer>
      <div className="wrap">
        <div className="foot">
          <div>
            <Logo />
            <p>{s.about?.split(".")[0]}.</p>
            {demo && <small>Local demo · Sample data</small>}
          </div>
          <div>
            <h3>{t("Shop", "खरेदी")}</h3>
            {categories.map((c) => (
              <Link key={c.id} to={"/shop/" + c.id}>
                {c.name}
              </Link>
            ))}
          </div>
          <div>
            <h3>{t("Quick links", "महत्त्वाचे दुवे")}</h3>
            {[
              ["about", "About us"],
              ["contact", "Contact us"],
              ["wholesale", "Wholesale"],
              ["track", "Track order"],
              ["account", "My account"],
              ["admin/login", "Admin login"],
            ].map(([url, n]) => (
              <Link
                key={url}
                reloadDocument={url.startsWith("admin")}
                to={"/" + url}
              >
                {t(
                  n,
                  {
                    about: "आमच्याबद्दल",
                    contact: "संपर्क",
                    wholesale: "घाऊक",
                    track: "ऑर्डर तपासा",
                    account: "माझे खाते",
                  }[url],
                )}
              </Link>
            ))}
          </div>
          <div>
            <h3>{t("Get in touch", "संपर्क")}</h3>
            {s.phone && (
              <a href={"tel:" + s.phone}>
                <Phone />
                {s.phone}
              </a>
            )}
            {s.email && (
              <a href={"mailto:" + s.email}>
                <Mail />
                {s.email}
              </a>
            )}
            {s.address && (
              <p>
                <MapPin />
                {s.address}
              </p>
            )}
            {s.hours && (
              <p>
                <Clock />
                {s.hours}
              </p>
            )}
            {["maps", "instagram", "facebook"].map(
              (k) =>
                s[k] && (
                  <a key={k} href={s[k]}>
                    {k === "maps" ? "Google Maps" : k}
                  </a>
                ),
            )}
            {s.fssai && <p>FSSAI {s.fssai}</p>}
            {s.gst && <p>GST {s.gst}</p>}
          </div>
        </div>
        <div className="legal">
          <span>
            © {new Date().getFullYear()} {s.name}
          </span>
          {["Shipping", "Privacy", "Terms", "Refund & cancellation"].map(
            (v, i) => (
              <Link
                key={v}
                to={"/policy/" + ["shipping", "privacy", "terms", "refund"][i]}
              >
                {v}
              </Link>
            ),
          )}
        </div>
      </div>
    </footer>
  );
}
