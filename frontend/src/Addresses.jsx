import { useEffect, useState } from "react";
import {
  LocateFixed,
  MapPin,
  Plus,
  Home,
  Building2,
  LoaderCircle,
  CheckCircle2,
} from "lucide-react";
import { api, profile, run, save, set, toast, useShop, zone } from "./store";
import { fullDate, indiaDay } from "../../shared";
import { Field } from "./common";
const sample = {
  house: "12",
  building: "Krishna Heights",
  street: "Vishrambag Road",
  area: "Vishrambag",
  landmark: "Near the park",
  city: "Sangli",
  state: "Maharashtra",
  pin: "416415",
};
const fields = {
  name: "Full Name",
  phone: "Mobile Number",
  alternate: "Alternate Mobile Number (optional)",
  pin: "PIN Code",
  house: "House Number / Flat Number",
  building: "Building / Apartment Name",
  street: "Street / Road",
  area: "Area / Locality",
  landmark: "Landmark (optional)",
  city: "City / District",
  state: "State",
  instructions: "Delivery Instructions (optional)",
};
export const addressLine = (a) =>
  [
    a.house || a.address,
    a.building,
    a.street,
    a.area,
    a.landmark,
    a.city,
    a.state,
    a.pin,
  ]
    .filter(Boolean)
    .join(", ");
export function Recipient({ a }) {
  return (
    <div className="recipient">
      <div className="row">
        <b>{a.name}</b>
        <span className="tag">{a.type || "Home"}</span>
      </div>
      <p>{addressLine(a)}</p>
      <span>
        +91 {a.phone}
        {a.alternate ? " · " + a.alternate : ""}
      </span>
      {a.instructions && <p>{a.instructions}</p>}
    </div>
  );
}
export function Addresses({ onDeliver, initial }) {
  const { user, zones, pin } = useShop(),
    saved = user.addresses || [],
    checkout = !!onDeliver;
  const [editing, setEditing] = useState(
      initial
        ? saved.findIndex(
            (x) =>
              x.phone === initial.phone &&
              x.address === initial.address &&
              x.pin === initial.pin,
          )
        : saved.length
          ? null
          : -1,
    ),
    [selected, select] = useState(
      Math.max(
        0,
        saved.findIndex((x) => x.isDefault),
      ),
    ),
    [keep, setKeep] = useState(true),
    [loading, setLoading] = useState(false),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  function fresh() {
    const rule = zone(zones, pin);
    return {
      name: user.phone && !user.addresses?.length ? "" : user.name,
      phone: user.phone || "",
      pin: pin || "",
      type: "Home",
      city: rule?.state ? rule.name : "",
      state: rule?.state || "",
      isDefault: !saved.length,
    };
  }
  const [draft, setDraft] = useState(initial || fresh);
  const validPin = /^[1-9]\d{5}$/.test(draft.pin),
    rule = validPin && zone(zones, draft.pin);
  async function persist(addresses) {
    await api.put("/me", {
      addresses,
      ...(user.phone && user.name.startsWith("Shopper ") && addresses[0]
        ? { name: addresses[0].name }
        : {}),
    });
    await profile();
    toast("Saved addresses updated");
  }
  function change(k, v) {
    const z = k === "pin" && zone(zones, v);
    setDraft((old) => ({
      ...old,
      [k]: v,
      ...(k === "pin" && v.length === 6
        ? { city: z?.state ? z.name : "", state: z?.state || "" }
        : {}),
    }));
  }
  function locate() {
    if (!navigator.geolocation)
      return setNotice(
        "Location unavailable. Enter your address manually or use the Sangli demo.",
      );
    setLoading(true);
    setNotice("");
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          if (!import.meta.env.VITE_GEOCODER_URL) throw Error();
          const url = new URL(
            import.meta.env.VITE_GEOCODER_URL,
            location.origin,
          );
          if (url.origin !== location.origin) throw Error();
          url.searchParams.set("lat", coords.latitude);
          url.searchParams.set("lon", coords.longitude);
          const data = await (
            await fetch(url, { signal: AbortSignal.timeout(8000) })
          ).json();
          const entries = Object.entries(data.address || data).filter(
            ([k, v]) => k in sample && typeof v === "string",
          );
          if (!entries.length) throw Error();
          setDraft((d) => ({ ...d, ...Object.fromEntries(entries) }));
          setNotice(
            "Detected location. Verify house number, building and landmark before confirming.",
          );
        } catch {
          setNotice(
            "Location detected. Address lookup is not configured or unavailable. Enter details manually or use the Sangli demo.",
          );
        } finally {
          setLoading(false);
        }
      },
      () => {
        setLoading(false);
        setNotice(
          "Location permission denied or unavailable. Enter details below or use the Sangli demo.",
        );
      },
      { timeout: 8500 },
    );
  }
  function deliver(a) {
    save("pin", a.pin);
    set({ pin: a.pin });
    onDeliver(a);
  }
  function edit(index) {
    setDraft(saved[index] || fresh());
    setEditing(index);
    setKeep(true);
    setNotice("");
  }
  async function submit() {
    if (!rule || busy) return;
    setBusy(true);
    try {
      let a = {
        ...draft,
        address: [draft.house, draft.building, draft.street, draft.area]
          .filter(Boolean)
          .join(", "),
      };
      if (keep || !checkout) {
        const next = saved.map((x) =>
          a.isDefault ? { ...x, isDefault: false } : x,
        );
        if (editing >= 0) next[editing] = a;
        else {
          const same = next.findIndex(
            (x) =>
              x.address === a.address && x.pin === a.pin && x.phone === a.phone,
          );
          if (same >= 0) next[same] = a;
          else next.push(a);
        }
        if (!next.some((x) => x.isDefault)) next[0].isDefault = true;
        await persist(next);
      }
      if (checkout) deliver(a);
      else setEditing(null);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={checkout ? "stack" : "wrap page stack accountPage"}>
      {!checkout && <h2>Saved Addresses</h2>}
      {editing === null ? (
        <>
          {saved.map((a, i) => {
            const z = zone(zones, a.pin);
            return (
              <div
                key={i}
                className={
                  "addressCard " + (checkout && selected === i ? "picked" : "")
                }
              >
                <label className="row">
                  {checkout && (
                    <input
                      type="radio"
                      checked={selected === i}
                      name="saved"
                      onChange={() => select(i)}
                    />
                  )}
                  <Recipient a={a} />
                </label>
                <div className="row flex-wrap">
                  {a.isDefault ? (
                    <span className="tag">Default</span>
                  ) : (
                    <button
                      className="link"
                      onClick={run(() =>
                        persist(
                          saved.map((x, j) => ({ ...x, isDefault: i === j })),
                        ),
                      )}
                    >
                      Set default
                    </button>
                  )}
                  <button className="link" onClick={() => edit(i)}>
                    Edit
                  </button>
                  <button
                    className="link danger"
                    onClick={run(async () => {
                      if (!confirm("Delete this address?")) return;
                      const next = saved.filter((_, j) => i !== j);
                      if (next.length && !next.some((x) => x.isDefault))
                        next[0].isDefault = true;
                      await persist(next);
                      select(0);
                      if (!next.length) edit(-1);
                    })}
                  >
                    Delete
                  </button>
                </div>
                {checkout &&
                  selected === i &&
                  (z ? (
                    <>
                      <p>
                        Delivery by {fullDate(indiaDay(Date.now(), z.days))}
                      </p>
                      <button className="btn" onClick={() => deliver(a)}>
                        Deliver Here
                      </button>
                    </>
                  ) : (
                    <p className="error">Delivery unavailable for this PIN</p>
                  ))}
              </div>
            );
          })}
          <button className="link" onClick={() => edit(-1)}>
            <Plus />
            Add a new address
          </button>
        </>
      ) : (
        <>
          <div className="row flex-wrap">
            <button className="btn outline" disabled={loading} onClick={locate}>
              {loading ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <LocateFixed />
              )}
              Use My Current Location
            </button>
            <button
              disabled={loading}
              className="link"
              onClick={() => {
                setDraft((d) => ({ ...d, ...sample }));
                setNotice(
                  "Simulated Sangli address. Verify house number, building and landmark before confirming.",
                );
              }}
            >
              Use demo location · Sangli
            </button>
          </div>
          {notice && (
            <p className="hint" role="status">
              {notice}
            </p>
          )}
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              run(submit)();
            }}
          >
            <div className="fields">
              {Object.entries(fields).map(([k, label]) => {
                const mobile = ["phone", "alternate"].includes(k),
                  numeric = mobile || k === "pin";
                return (
                  <Field
                    key={k}
                    label={label}
                    name={k}
                    type={k === "instructions" ? "textarea" : "text"}
                    required={!label.includes("optional") && k !== "building"}
                    minLength={
                      ["name", "street", "area", "city", "state"].includes(k)
                        ? 2
                        : 1
                    }
                    maxLength={mobile ? 10 : k === "pin" ? 6 : 200}
                    value={draft[k] || ""}
                    inputMode={numeric ? "numeric" : undefined}
                    pattern={
                      mobile
                        ? "[6-9][0-9]{9}"
                        : k === "pin"
                          ? "[1-9][0-9]{5}"
                          : undefined
                    }
                    onChange={(e) =>
                      change(
                        k,
                        numeric
                          ? e.target.value.replace(/\D/g, "")
                          : e.target.value,
                      )
                    }
                  />
                );
              })}
            </div>
            {validPin && (
              <div className={rule ? "hint" : "error"}>
                {rule
                  ? "Delivery by " + fullDate(indiaDay(Date.now(), rule.days))
                  : "Delivery is unavailable for this PIN code"}
              </div>
            )}
            <div className="row flex-wrap">
              {["Home", "Work", "Other"].map((x) => (
                <label key={x}>
                  <input
                    type="radio"
                    checked={draft.type === x}
                    onChange={() => change("type", x)}
                  />
                  {x}
                </label>
              ))}
            </div>
            {checkout && editing === -1 && (
              <label>
                <input
                  type="checkbox"
                  checked={keep}
                  onChange={(e) => setKeep(e.target.checked)}
                />
                Save address
              </label>
            )}
            {keep && (
              <label>
                <input
                  type="checkbox"
                  checked={!!draft.isDefault}
                  onChange={(e) => change("isDefault", e.target.checked)}
                />
                Set as default address
              </label>
            )}
            <div className="row">
              <button className="btn" disabled={busy || loading || !rule}>
                {checkout ? "Deliver Here" : "Save address"}
              </button>
              {saved.length > 0 && (
                <button
                  type="button"
                  className="link"
                  onClick={() => setEditing(null)}
                >
                  Saved addresses
                </button>
              )}
            </div>
          </form>
        </>
      )}
    </div>
  );
}
