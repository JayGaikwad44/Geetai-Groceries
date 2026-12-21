import { buyNow, change } from "./store";
import { labels } from "./translations";
import { useState, useEffect, useRef } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  Leaf,
  ShoppingCart,
  Check,
  Share2,
  Eye,
  PackageCheck,
  Truck,
  Sprout,
  ShieldCheck,
  ZoomIn,
} from "lucide-react";
import {
  useShop,
  useLang,
  add,
  weight,
  money,
  discount,
  read,
  save,
  toast,
  api,
  run,
  search,
} from "./store";
import {
  Pin,
  SelectPack,
  Counter,
  Price,
  HeartButton,
  Heading,
  Empty,
  Modal,
} from "./common";
function Hero({ slides }) {
  const [slideIndex, setSlideIndex] = useState(0),
    [paused, setPaused] = useState(false),
    start = useRef(),
    t = useLang();
  const move = (d) =>
    setSlideIndex((i) => (i + d + slides.length) % slides.length);
  useEffect(() => {
    if (
      !paused &&
      slides.length > 1 &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      let timer = setInterval(() => move(1), 4000);
      return () => clearInterval(timer);
    }
  }, [paused, slides.length, slideIndex]);
  const b = slides[slideIndex % slides.length];
  if (!b) return null;
  const local =
    {
      "dry-fruits": [
        "प्रीमियम सुकामेवा",
        "प्रत्येक घासात निसर्गाची समृद्धी अनुभवा.",
        "सुकामेवा खरेदी करा",
      ],
      spices: ["भारतीय मसाले", "स्वयंपाकघरात अस्सल चव आणा.", "मसाले पहा"],
      pulses: ["रोजच्या डाळी", "रोजच्या जेवणासाठी उत्तम डाळी.", "खरेदी करा"],
    }[b.id] || [];
  const [first, ...rest] = t(b.name, local[0]).split(" ");
  return (
    <section
      className="hero"
      aria-label="Promotions"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(e) => {
        setPaused(true);
        start.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        let dx = start.current - e.changedTouches[0].clientX;
        if (Math.abs(dx) > 50) move(Math.sign(dx));
        setPaused(false);
      }}
    >
      <AnimatePresence initial={false}>
        <motion.div
          className="slide"
          key={b.id}
          initial={{
            opacity: 0,
          }}
          animate={{
            opacity: 1,
          }}
          exit={{
            opacity: 0,
          }}
          transition={{
            duration: 0.5,
          }}
        >
          <img fetchPriority="high" src={b.image} alt="" />
          <div className="wrap">
            <div className={"copy " + (b.name.length > 23 ? "long" : "")}>
              <div className="kicker">
                <Sprout />
                {t("Nature’s finest", "निसर्गाची देणगी")}
                <i />
              </div>
              <h1>
                {first} <em>{rest.join(" ")}</em>
              </h1>
              <p>{t(b.subtitle, local[1])}</p>
              <Link className="btn" to={b.link}>
                {t(b.button, local[2])}
                <ArrowRight />
              </Link>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
      {slides.length > 1 && (
        <>
          <button
            aria-label="Previous slide"
            className="prev"
            onClick={() => move(-1)}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label="Next slide"
            className="next"
            onClick={() => move(1)}
          >
            <ChevronRight />
          </button>
          <div className="dots">
            {slides.map((x, i) => (
              <button
                key={x.id}
                aria-label={"Slide " + (i + 1)}
                className={x === b ? "on" : ""}
                onClick={() => setSlideIndex(i)}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
export function Home() {
  const { categories, products, banners, settings: s } = useShop(),
    t = useLang(),
    [reviewIndex, setReviewIndex] = useState(0);
  const reviews = products.flatMap((p) =>
      p.reviews.map((r) => ({
        ...r,
        product: p.name,
      })),
    ),
    r = reviews[reviewIndex % reviews.length];
  const recent = read("recent")
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean);
  return (
    <>
      <Hero slides={banners.filter((b) => !b.offer)} />
      <div className="wrap">
        <section className="cats">
          <Heading>{t("Shop by Category", "विभागानुसार खरेदी")}</Heading>
          <div>
            {categories.map((c, i) => (
              <Link key={c.id} to={"/shop/" + c.id}>
                <div
                  style={{
                    background: [
                      "#fbefda",
                      "#ffebe0",
                      "#f9f4d8",
                      "#eaf4e3",
                      "#f6e9df",
                      "#edf3de",
                    ][i % 6],
                  }}
                >
                  <img src={c.image} alt="" />
                </div>
                {t(c.name, c.mr)}
              </Link>
            ))}
          </div>
        </section>
        <Shelf
          title={t("Bestsellers", "लोकप्रिय उत्पादने")}
          products={products.filter((p) => p.best).slice(0, 4)}
          link="/shop?sort=Bestselling"
        />
        {banners
          .filter((b) => b.offer)
          .map((b) => (
            <section
              className="promo"
              key={b.id}
              style={{
                backgroundImage: 'url("' + b.image + '")',
              }}
            >
              <h2>{b.name}</h2>
              <p>{b.subtitle}</p>
              <Link className="btn" to={b.link}>
                {b.button}
                <ArrowRight />
              </Link>
            </section>
          ))}
        <Shelf
          title={t("Featured Products", "निवडक उत्पादने")}
          products={products.filter((p) => p.featured).slice(0, 4)}
          link="/shop?sort=Newest"
        />
        {s.strengths && (
          <section className="section">
            <Heading>{t("Why choose Geetai?", "गीताई का निवडावे?")}</Heading>
            <div className="strengths">
              {s.strengths.split("|").map((x, i) => {
                const Icon = [Leaf, ShieldCheck, PackageCheck, Truck][i % 4];
                return (
                  <div key={i}>
                    <Icon />
                    {x}
                  </div>
                );
              })}
            </div>
          </section>
        )}
        <section className="story">
          <img loading="lazy" src="/hero2.webp" />
          <div>
            <h2>{t("About " + s.name, "गीताई बद्दल")}</h2>
            <p>{s.about}</p>
            <Link className="link" to="/about">
              {t("Read more", "आणखी वाचा")} <ArrowRight />
            </Link>
          </div>
        </section>
        <section className="bulk">
          <div>
            <h2>{t("Buying in bulk?", "घाऊक खरेदी करायची आहे?")}</h2>
            <p>
              For retailers, hotels, restaurants, caterers and corporate
              gifting.
            </p>
          </div>
          <Link className="btn" to="/wholesale">
            {t("Request Bulk Pricing", "घाऊक दर विचारा")} <ArrowRight />
          </Link>
        </section>
        {r && (
          <section className="reviews">
            <Heading>{t("Customer reviews", "ग्राहकांचे अभिप्राय")}</Heading>
            <p>“{r.comment}”</p>
            <b>
              {r.name} · {r.product} · {r.rating}/5
            </b>
            {reviews.length > 1 && (
              <button
                className="icon"
                onClick={() => setReviewIndex(reviewIndex + 1)}
                aria-label="Next review"
              >
                <ChevronRight />
              </button>
            )}
          </section>
        )}
        <Shelf
          title={t("Recently viewed", "नुकतीच पाहिलेली उत्पादने")}
          products={recent.slice(0, 4)}
        />
      </div>
    </>
  );
}
export function Shelf({ title, products, link }) {
  const t = useLang();
  return products.length ? (
    <section className="section">
      <div className="between">
        <h2>{title}</h2>
        {link && (
          <Link className="link" to={link}>
            {t("View all", "सर्व पहा")} <ArrowRight />
          </Link>
        )}
      </div>
      <Grid products={products} />
    </section>
  ) : null;
}
function Grid({ products }) {
  return (
    <div className="gridP">
      {products.map((p) => (
        <Card key={p.id + (p.initial || "")} p={p} />
      ))}
    </div>
  );
}
function Card({ p }) {
  const [sku, setSku] = useState(
      () =>
        p.initial ||
        p.variants.find((v) =>
          useShop.getState().cart.some((l) => l.sku === v.sku),
        )?.sku,
    ),
    [quick, setQuick] = useState(false),
    cart = useShop((s) => s.cart),
    t = useLang(),
    v = p.variants.find((x) => x.sku === sku) || p.variants[0],
    qty = cart.find((i) => i.sku === v.sku)?.qty,
    url = "/product/" + p.id + "?sku=" + v.sku;
  return (
    <article className="card">
      <div className="photo">
        <Link to={url}>
          <img loading="lazy" alt={p.name} src={v.images[0] || p.images[0]} />
        </Link>
        <HeartButton id={p.id} />
        {!!discount(v) && <span className="off">{discount(v)}% OFF</span>}
        <button
          aria-label="Quick view"
          className="icon quick"
          onClick={() => setQuick(true)}
        >
          <Eye />
        </button>
      </div>
      <div className="cardbody">
        <Link to={url}>{t(p.name, p.mr)}</Link>
        <SelectPack p={p} v={v} select={(x) => setSku(x.sku)} />
        <div className="between">
          <Price v={v} />
          <small className="stock">
            {v.available ? t("In stock", "उपलब्ध") : "Sold out"}
          </small>
        </div>
        {qty ? (
          <motion.div
            className="cardQty"
            initial={{ scale: 0.95 }}
            animate={{ scale: 1 }}
          >
            <Counter
              min={0}
              qty={qty}
              max={v.available}
              onChange={(n) => change(v.sku, n)}
            />
            <span>
              <Check size={16} />
              In cart
            </span>
          </motion.div>
        ) : (
          <motion.button
            className="btn"
            whileTap={{ scale: 0.95 }}
            disabled={!v.available}
            onClick={() => add(v)}
          >
            <ShoppingCart />
            {t("Add to Cart", "कार्टमध्ये टाका")}
          </motion.button>
        )}
      </div>
      {quick && (
        <Modal close={() => setQuick(false)}>
          <Details p={p} initial={v} quick />
        </Modal>
      )}
    </article>
  );
}
function Details({ p, initial, quick }) {
  const [sku, setSku] = useState(initial?.sku),
    [qty, setQty] = useState(1),
    [imageIndex, setImageIndex] = useState(0),
    [zoom, setZoom] = useState(false),
    nav = useNavigate(),
    t = useLang();
  const v = p.variants.find((a) => a.sku === sku) || p.variants[0],
    images = [...new Set([...v.images, ...p.images])];
  const url = "/product/" + p.id + "?sku=" + v.sku;
  useEffect(() => {
    if (!quick) {
      document.title = p.name + " | Geetai Groceries";
      save(
        "recent",
        [p.id, ...read("recent").filter((k) => k !== p.id)].slice(0, 8),
      );
    }
  }, [p.id]);
  return (
    <>
      <div className="detail">
        <div>
          <button
            className="zoom"
            aria-label="Zoom image"
            onClick={() => setZoom(true)}
          >
            <img src={images[imageIndex]} />
            <ZoomIn />
          </button>
          {images.length > 1 && (
            <div className="row">
              {images.map((x, i) => (
                <button key={x} onClick={() => setImageIndex(i)}>
                  <img src={x} width="64" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="stack">
          <div className="between">
            <h2>{t(p.name, p.mr)}</h2>
            <div className="row">
              <HeartButton id={p.id} />
              <button
                aria-label="Share"
                className="icon"
                onClick={run(async () => {
                  let link = location.origin + url;
                  if (navigator.share)
                    await navigator.share({
                      url: link,
                    });
                  else {
                    await navigator.clipboard.writeText(link);
                    toast("Product link copied");
                  }
                })}
              >
                <Share2 />
              </button>
            </div>
          </div>
          {!!p.rating && (
            <div>
              ★ {p.rating.toFixed(1)} ({p.reviews.length})
            </div>
          )}
          <p>{p.description}</p>
          <div className="row">
            <Price v={v} />
            {!!discount(v) && <b>{discount(v)}% off</b>}
          </div>
          <small>
            {money((v.price * 100) / v.grams)} / 100 g ·{" "}
            {v.available ? t("In stock", "उपलब्ध") : t("Sold out", "संपले")}
          </small>
          <SelectPack
            p={p}
            v={v}
            select={(x) => {
              setSku(x.sku);
              setQty(1);
              setImageIndex(0);
            }}
          />
          <Counter qty={qty} max={v.available} onChange={setQty} />
          <div className="row">
            <button
              className="btn"
              disabled={!v.available}
              onClick={() => add(v, qty)}
            >
              {t("Add to Cart", "कार्टमध्ये टाका")}
            </button>
            <button
              className="btn outline"
              disabled={!v.available}
              onClick={() => {
                buyNow(nav, v, qty);
              }}
            >
              {t("Buy now", "खरेदी करा")}
            </button>
          </div>
          {quick ? (
            <Link className="link" to={url}>
              Full details <ArrowRight />
            </Link>
          ) : (
            <Pin />
          )}
          {["ingredients", "nutrition", "storage", "shelf", "allergens"].map(
            (k) =>
              p[k] && (
                <p key={k}>
                  <b>{k === "shelf" ? "Shelf life" : k}</b> — {p[k]}
                </p>
              ),
          )}
        </div>
      </div>
      {zoom && (
        <Modal close={() => setZoom(false)}>
          <img className="large" src={images[imageIndex]} />
        </Modal>
      )}
      {!quick && (
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Product",
            name: p.name,
            image: images.map((i) => new URL(i, location.href).href),
            description: p.description,
            sku: v.sku,
            offers: {
              "@type": "Offer",
              priceCurrency: "INR",
              price: v.price,
              availability:
                "https://schema.org/" +
                (v.available ? "InStock" : "OutOfStock"),
            },
          })}
        </script>
      )}
    </>
  );
}
export function Product() {
  const t = useLang();
  const { id } = useParams(),
    [q] = useSearchParams(),
    { products, user } = useShop(),
    p = products.find((x) => x.id === id);
  if (!p) return <Empty title="Product unavailable" />;
  return (
    <div className="wrap page">
      <Details
        key={id + q}
        p={p}
        initial={p.variants.find((v) => v.sku === q.get("sku"))}
      />
      <h2>{t("Customer reviews", "ग्राहकांचे अभिप्राय")}</h2>
      {p.reviews.map((r, i) => (
        <p key={i}>
          {r.name} · ★ {r.rating} — {r.comment}
        </p>
      ))}
      {!p.reviews.length && (
        <p>{t("No published reviews yet.", "अजून अभिप्राय नाहीत.")}</p>
      )}
      {user && (
        <form
          className="row reviewForm"
          onSubmit={(e) => {
            e.preventDefault();
            let el = e.target;
            run(async () => {
              await api.post("/reviews", {
                product: id,
                rating: +el.rating.value,
                comment: el.comment.value,
              });
              toast("Submitted for approval");
              el.reset();
            })();
          }}
        >
          <select aria-label="Rating" name="rating">
            {[5, 4, 3, 2, 1].map((x) => (
              <option key={x} value={x}>
                {x} stars
              </option>
            ))}
          </select>
          <input
            name="comment"
            aria-label="Review"
            placeholder="Review your purchase"
            required
          />
          <button className="btn">Submit</button>
        </form>
      )}
      <Shelf
        title={t("You may also like", "तुम्हाला हे देखील आवडेल")}
        products={products
          .filter((x) => x.id !== id && x.category === p.category)
          .slice(0, 4)}
      />
    </div>
  );
}
export function Shop({ wishlist }) {
  const { category } = useParams(),
    [params, update] = useSearchParams(),
    { products, categories, wish } = useShop(),
    t = useLang();
  const f = Object.fromEntries(params),
    values = products.filter(
      (p) =>
        (!category || category === p.category) &&
        (!wishlist || wish.includes(p.id)) &&
        search(p, f.q),
    );
  const packs = values.flatMap((p) => p.variants);
  const opts = (key, title, arr) => (
    <select
      aria-label={title}
      value={f[key] || ""}
      onChange={(e) =>
        update({
          ...f,
          [key]: e.target.value,
        })
      }
    >
      <option value="">{t(title, labels[title])}</option>
      {[...new Set(arr.filter(Boolean))].map((k) => (
        <option value={k} key={k}>
          {t(k, labels[k])}
        </option>
      ))}
    </select>
  );
  let list = values.flatMap((p) => {
    if ((f.sub && p.sub !== f.sub) || (f.rating && p.rating < +f.rating))
      return [];
    let vs = p.variants.filter(
      (v) =>
        (!f.weight || weight(v.grams) === f.weight) &&
        (!f.variety || v.variety === f.variety) &&
        (!f.price || v.price <= +f.price) &&
        (!f.min || v.price >= +f.min) &&
        (!f.discount || discount(v) >= +f.discount) &&
        (!f.stock || v.available),
    );
    if (f.sort?.startsWith("Price"))
      vs.sort((a, b) => (a.price - b.price) * (f.sort === "Price ↑" ? 1 : -1));
    return vs.length
      ? [
          {
            ...p,
            initial: Object.values(f).some(Boolean) ? vs[0].sku : undefined,
            cost: vs[0].price,
          },
        ]
      : [];
  });
  list.sort(
    (a, b) =>
      ({
        "Price ↑": a.cost - b.cost,
        "Price ↓": b.cost - a.cost,
        Newest: b.createdAt.localeCompare(a.createdAt),
        Bestselling: Number(b.best) - Number(a.best),
        Popularity: b.reviews.length - a.reviews.length || b.rating - a.rating,
      })[f.sort] || 0,
  );
  let cat = categories.find((c) => category === c.id);
  return (
    <div className="wrap page">
      <h2>
        {wishlist
          ? t("My wishlist", "माझ्या आवडी")
          : f.q
            ? "Results for “" + f.q + "”"
            : cat
              ? t(cat.name, cat.mr)
              : t("All products", "सर्व उत्पादने")}
      </h2>
      {!wishlist && (
        <>
          <div className="chips">
            {[
              {
                name: "All",
                mr: "सर्व",
                id: "",
              },
              ...categories,
            ].map((c) => (
              <Link
                className={c.id === (category || "") ? "chosen" : ""}
                key={c.id}
                to={"/shop/" + c.id}
              >
                {t(c.name, c.mr)}
              </Link>
            ))}
          </div>
          <div className="filters">
            {opts(
              "sub",
              "Subcategory",
              values.map((p) => p.sub),
            )}
            {opts(
              "variety",
              "Variety",
              packs.map((v) => v.variety),
            )}
            {opts(
              "weight",
              "Weight",
              packs.map((v) => weight(v.grams)),
            )}
            {["min", "price"].map((k) => (
              <input
                key={k}
                aria-label={k}
                type="number"
                min="0"
                placeholder={k === "min" ? "Min ₹" : "Max ₹"}
                value={f[k] || ""}
                onChange={(e) =>
                  update({
                    ...f,
                    [k]: e.target.value,
                  })
                }
              />
            ))}
            {opts("discount", "Min % off", [5, 10, 15, 20, 30])}
            {opts("rating", "Min stars", [3, 4, 5])}
            {opts("sort", "Sort by", [
              "Price ↑",
              "Price ↓",
              "Bestselling",
              "Newest",
              "Popularity",
            ])}
            <label>
              <input
                type="checkbox"
                checked={!!f.stock}
                onChange={(e) =>
                  update({
                    ...f,
                    stock: e.target.checked ? "1" : "",
                  })
                }
              />{" "}
              {t("In stock", "उपलब्ध")}
            </label>
            <button className="link" onClick={() => update({})}>
              {t("Reset", "पुन्हा निवडा")}
            </button>
          </div>
        </>
      )}
      {list.length ? (
        <Grid products={list} />
      ) : (
        <Empty
          title={
            wishlist
              ? t("Your wishlist is empty", "आवड यादी रिकामी आहे")
              : t("No matching products", "कोणतेही उत्पादन सापडले नाही")
          }
          detail="Explore the full collection."
        />
      )}
    </div>
  );
}
