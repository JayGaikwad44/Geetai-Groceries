import { useState } from "react";
import { api, problem } from "./store";
import { Upload, X } from "lucide-react";
const specs = {
  products:
    "name mr category sub aliases description images ingredients nutrition storage shelf allergens position best featured enabled",
  productVariants:
    "product sku variety grams mrp price images loose stock position enabled",
  categories: "name mr subcategories image position enabled",
  coupons: "id type product value minimum limit expiry enabled",
  banners: "name subtitle image button link position start end offer enabled",
  deliveryZones:
    "name state pins days charge minimum free cod codCharge enabled",
  inventory: "stock reason",
  wholesaleEnquiries: "status notes",
  contactEnquiries: "status notes",
  reviews: "approved",
  settings:
    "name logo announcement phone email whatsapp address hours maps facebook instagram fssai gst about strengths shipping privacy terms refund",
};
export const names = {
  mr: "Marathi name",
  sub: "Subcategory",
  subcategories: "Subcategories, comma separated",
  aliases: "Search aliases",
  stock: "Stock (grams for loose, units for packed)",
  best: "Bestselling",
  loose: "Loose inventory",
  mrp: "MRP (₹)",
  price: "Selling price (₹)",
  grams: "Weight in grams",
  position: "Display order",
  shelf: "Shelf life",
  sku: "SKU",
  id: "Coupon code",
  pins: "PIN codes, prefixes (411*) or * for other locations",
  minimum: "Minimum order (₹)",
  free: "Free delivery threshold (₹)",
  days: "Delivery duration (days)",
  cod: "COD available",
  codCharge: "COD handling charge (₹)",
  charge: "Delivery charge (₹)",
  offer: "Special offer instead of hero slide",
  limit: "Usage limit (0 for unlimited)",
  link: "Link (e.g. /shop/spices)",
  strengths: "Business strengths separated by |",
  notifications: "Enable WhatsApp notifications",
  pickup: "Enable store pickup",
  notes: "Internal notes",
  reason: "Adjustment reason",
  refund: "Refund and cancellation policy",
  product: "Product",
  type: "Coupon type",
  fssai: "FSSAI",
  gst: "GST",
  whatsapp: "WhatsApp",
  maps: "Google Maps URL",
};
const nums =
    "grams mrp price stock position charge minimum free limit value days codCharge".split(
      " ",
    ),
  checks =
    "enabled cod featured best loose offer pickup notifications approved".split(
      " ",
    ),
  areas =
    "ingredients storage nutrition allergens notes about strengths shipping privacy terms refund description".split(
      " ",
    );
function Images({ value, onChange, multiple }) {
  const [busy, setBusy] = useState(false),
    urls = multiple ? value || [] : value ? [value] : [];
  return (
    <div className="stack wide">
      <div className="row thumbs">
        {urls.map((url, i) => (
          <div key={i}>
            <img src={url} alt="Uploaded" />
            <button
              type="button"
              aria-label="Remove image"
              onClick={() =>
                onChange(multiple ? urls.filter((_, j) => i !== j) : "")
              }
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
      <label className="link">
        <Upload />
        {busy ? "Uploading…" : multiple ? "Upload images" : "Upload image"}
        <input
          hidden
          disabled={busy}
          type="file"
          multiple={multiple}
          accept="image/jpeg,image/webp,image/png"
          onChange={(e) => {
            const f = new FormData();
            for (const file of e.target.files) f.append("images", file);
            setBusy(true);
            api
              .post("/admin/upload", f)
              .then((r) =>
                onChange(multiple ? [...urls, ...r.data] : r.data[0]),
              )
              .catch(problem)
              .finally(() => setBusy(false));
          }}
        />
      </label>
      <small>JPEG, PNG or WebP · 6 MB each</small>
    </div>
  );
}
export function Editor({ kind, row, data, save, title }) {
  const fields = specs[kind].split(" "),
    [draft, setDraft] = useState(() => ({
      ...Object.fromEntries(
        fields.map((k) => [
          k,
          nums.includes(k)
            ? 0
            : checks.includes(k)
              ? k === "enabled"
              : k === "images"
                ? []
                : "",
        ]),
      ),
      ...(kind === "deliveryZones"
        ? { days: 5, cod: true, codCharge: 10 }
        : {}),
      ...row,
    })),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const options = {
    type: ["Percent", "Fixed", "Free delivery"],
    status: ["New", "Contacted", "In progress", "Closed"],
    category: data.categories,
    product: data.products,
  };
  const change = (k, v) =>
    setDraft((old) => ({
      ...old,
      [k]: v,
    }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = {
        ...draft,
      };
      for (let n of nums) if (fields.includes(n)) body[n] = Number(draft[n]);
      if (kind === "inventory") body.previous = row.stock;
      if (kind === "productVariants" && !row.id && draft.loose) {
        const group = data.productVariants.find(
          (v) =>
            v.loose &&
            v.product === draft.product &&
            v.variety === draft.variety,
        );
        if (group)
          body.stock =
            data.inventory.find((i) => i.id === group.stockId)?.stock || 0;
      }
      await save(kind, body);
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="stack edit" onSubmit={submit}>
      <h3>{title}</h3>
      {kind === "inventory" && (
        <p>
          {row.id} · {row.loose ? "Grams" : "Packs"} · Current balance{" "}
          {row.stock}
        </p>
      )}
      {kind.endsWith("Enquiries") && (
        <div className="stack">
          <b>
            {row.name} · {row.business}
          </b>
          <a className="link" href={"tel:" + row.phone}>
            {row.phone}
          </a>
          <a className="link" href={"mailto:" + row.email}>
            {row.email}
          </a>
          <p>{row.message}</p>
        </div>
      )}
      {kind === "reviews" && (
        <p>
          {row.name} · {row.product} · {row.rating}/5 — {row.comment}
        </p>
      )}
      {kind === "productVariants" && (
        <p>
          Loose packs of the same variety share one balance in grams. Initial
          stock applies only to a new balance. Adjust existing balances in
          Inventory.
        </p>
      )}
      <div className="fields">
        {fields.map((k) => {
          if (kind === "productVariants" && row.id && k === "stock")
            return null;
          const label = names[k] || k[0].toUpperCase() + k.slice(1);
          const required =
            ([
              "id",
              "sku",
              "type",
              "category",
              "name",
              "variety",
              "reason",
              "button",
              "link",
              "pins",
              "eta",
            ].includes(k) &&
              !(kind === "deliveryZones" && k === "name")) ||
            (k === "product" && kind !== "coupons");
          const props = {
            name: k,
            value: draft[k] ?? "",
            required,
            onChange: (e) => change(k, e.target.value),
            disabled:
              !!row.id &&
              (["id", "sku"].includes(k) ||
                (kind === "productVariants" &&
                  (k === "product" || (k === "variety" && row.loose)))),
          };
          if (["images", "image", "logo"].includes(k))
            return (
              <Images
                key={k}
                value={draft[k]}
                onChange={(v) => change(k, v)}
                multiple={k === "images"}
              />
            );
          if (checks.includes(k))
            return (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={!!draft[k]}
                  disabled={k === "loose" && !!row.id}
                  onChange={(e) => change(k, e.target.checked)}
                />
                {label}
              </label>
            );
          return (
            <label
              key={k}
              className={"field " + (areas.includes(k) ? "wide" : "")}
            >
              {label}
              {options[k] ? (
                <select {...props}>
                  <option value="">
                    {k === "product" && kind === "coupons"
                      ? "All products"
                      : "Select"}
                  </option>
                  {options[k].map((x) => (
                    <option key={x.id || x} value={x.id || x}>
                      {x.name || x}
                    </option>
                  ))}
                </select>
              ) : areas.includes(k) ? (
                <textarea {...props} />
              ) : (
                <input
                  {...props}
                  list={k === "sub" ? "groups" : undefined}
                  type={
                    nums.includes(k)
                      ? "number"
                      : ["start", "end", "expiry"].includes(k)
                        ? "date"
                        : "text"
                  }
                  step={nums.includes(k) ? "any" : undefined}
                  min={nums.includes(k) ? 0 : undefined}
                />
              )}
            </label>
          );
        })}
      </div>
      <datalist id="groups">
        {data.categories
          .find((c) => c.id === draft.category)
          ?.subcategories?.split(",")
          .map((x) => (
            <option key={x} value={x.trim()} />
          ))}
      </datalist>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button className="btn" disabled={busy}>
        {busy ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}
