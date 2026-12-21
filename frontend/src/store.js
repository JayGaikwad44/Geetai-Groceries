import { zone } from "../../shared.js";
export { zone };
import { create } from "zustand";
import axios from "axios";
export const api = axios.create({ baseURL: "/api", timeout: 30000 });
const ls = localStorage;
export function read(k, f = []) {
  try {
    return JSON.parse(ls.getItem(k)) ?? f;
  } catch {
    return f;
  }
}
export function save(k, v) {
  ls.setItem(k, JSON.stringify(v));
}
export const money = (n) =>
  "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const weight = (g) => (g >= 1000 ? g / 1000 + " kg" : g + " g");
export const date = (d) =>
  new Date(d).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
export const search = (p, q) =>
  !q ||
  q
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .every((w) =>
      [
        p.name,
        p.mr,
        p.aliases,
        p.sub,
        p.category,
        ...p.variants.map((v) => v.variety),
      ]
        .join(" ")
        .toLowerCase()
        .includes(w),
    );
export const discount = (v) => Math.round((1 - v.price / v.mrp) * 100);
export const findPack = (products, sku) => {
  let p = products.find((p) => p.variants.some((v) => v.sku === sku));
  return [p, p?.variants.find((v) => v.sku === sku)];
};
let timer,
  firebase,
  sdk,
  sync = Promise.resolve();
export const useShop = create((set) => ({
  loading: true,
  products: [],
  categories: [],
  settings: { logo: "/logo.svg", name: "Geetai Groceries" },
  cart: [],
  wish: [],
  pin: read("pin", ""),
  mr: read("mr", false),
  user: null,
  set,
}));
export const state = useShop.getState;
export const set = useShop.setState;
export function toast(message) {
  set({ message });
  clearTimeout(timer);
  timer = setTimeout(() => set({ message: "" }), 3600);
}
export function problem(e) {
  toast(e.response?.data?.error || e.message || "Please retry");
}
export function run(fn) {
  return (...args) =>
    Promise.resolve()
      .then(() => fn(...args))
      .catch(problem);
}
api.interceptors.request.use(async (config) => {
  const token = firebase?.currentUser
    ? await firebase.currentUser.getIdToken()
    : location.pathname.startsWith("/admin")
      ? sessionStorage.adminToken
      : sessionStorage.demo;
  if (token) config.headers.Authorization = "Bearer " + token;
  return config;
});
export async function refresh() {
  set((await api.get("/catalog")).data);
}
export async function init() {
  await refresh();
  if (!state().demo) {
    delete sessionStorage.demo;
    const { initializeApp } = await import("firebase/app");
    sdk = await import("firebase/auth");
    firebase = sdk.getAuth(initializeApp(state().firebase));
    await firebase.authStateReady();
  } else if (sessionStorage.demoNetwork !== location.origin)
    delete sessionStorage.demo;
  if (
    (location.pathname.startsWith("/admin")
      ? sessionStorage.adminToken
      : sessionStorage.demo) ||
    firebase?.currentUser
  )
    try {
      await profile(true);
    } catch (e) {
      if (e.response?.status !== 401) throw e;
      delete sessionStorage.demo;
      delete sessionStorage.adminToken;
      if (firebase) await sdk.signOut(firebase);
    }
  set({ loading: false });
}
export async function profile(merge = false) {
  const user = (await api.get("/me")).data;
  if (!merge) {
    set({ user });
    return user;
  }
  for (const key of ["cart", "wish"]) {
    const storageKey = "pending-" + user.id + "-" + key;
    const pending = sessionStorage.getItem(storageKey);
    if (pending) {
      user[key] = JSON.parse(pending);
      await api.put("/me", { [key]: user[key] });
      sessionStorage.removeItem(storageKey);
    }
  }
  set({ user, cart: user.cart, wish: user.wish });
  return user;
}
export async function login(action, form) {
  if (state().demo) {
    if (action === "forgot")
      return toast(
        "Password reset emails require Firebase. Demo email is disabled.",
      );
    sessionStorage[action === "admin" ? "adminToken" : "demo"] = (
      await api.post("/demo/" + action, form)
    ).data.token;
    sessionStorage.demoNetwork = location.origin;
  } else {
    if (action === "google")
      await sdk.signInWithPopup(firebase, new sdk.GoogleAuthProvider());
    else if (action === "forgot") {
      await sdk.sendPasswordResetEmail(firebase, form.email);
      return toast("Check your inbox for reset instructions.");
    } else if (action === "register") {
      const { user } = await sdk.createUserWithEmailAndPassword(
        firebase,
        form.email,
        form.password,
      );
      await sdk.updateProfile(user, { displayName: form.name });
      await sdk.sendEmailVerification(user);
    } else
      await sdk.signInWithEmailAndPassword(firebase, form.email, form.password);
  }
  return profile(true);
}
export async function logout() {
  await sync;
  if (state().demo) {
    await api.post("/demo/logout");
    delete sessionStorage[
      location.pathname.startsWith("/admin") ? "adminToken" : "demo"
    ];
  } else await sdk.signOut(firebase);
  set({ user: null, cart: [], wish: [], auth: null });
}
export function update(key, items) {
  set({ [key]: items });
  const user = state().user;
  if (!user) return;
  const storageKey = "pending-" + user.id + "-" + key,
    encoded = JSON.stringify(items);
  sessionStorage.setItem(storageKey, encoded);
  sync = sync
    .then(async () => {
      if (sessionStorage.getItem(storageKey) !== encoded) return;
      await api.put("/me", { [key]: items });
      if (sessionStorage.getItem(storageKey) === encoded)
        sessionStorage.removeItem(storageKey);
    })
    .catch(problem);
}
export function favorite(id) {
  if (!state().user) return signIn(() => favorite(id));
  const w = state().wish,
    on = w.includes(id);
  update("wish", on ? w.filter((i) => i !== id) : [...w, id]);
  toast(on ? "Removed from wishlist" : "Saved to wishlist");
}
export function change(sku, qty, old = sku) {
  const { cart, products } = state(),
    [p, v] = findPack(products, sku);
  const next = cart.filter((l) => l.sku !== old && l.sku !== sku);
  if (sku !== old) qty += cart.find((i) => i.sku === sku)?.qty || 0;
  if (qty) {
    if (!v || qty > Math.min(99, v.available) || next.length >= 40) {
      toast("Quantity unavailable");
      return false;
    }
    const need = next.reduce((n, l) => {
      const [, a] = findPack(products, l.sku);
      return n + (a?.stockId === v.stockId ? l.qty * a.grams : 0);
    }, 0);
    if (v.loose && need + qty * v.grams > v.gramsAvailable) {
      toast("Not enough stock");
      return false;
    }
    next.splice(
      Math.max(
        0,
        cart.findIndex((l) => l.sku === old),
      ),
      0,
      { sku, qty },
    );
  }
  update("cart", next);
  return true;
}
export function add(v, qty = 1) {
  if (!state().user) return signIn(() => add(v, qty));
  const ok = change(
    v.sku,
    (state().cart.find((l) => l.sku === v.sku)?.qty || 0) + qty,
  );
  if (ok) toast(state().mr ? "कार्टमध्ये जोडले" : "Added to cart");
  return ok;
}
export function useLang() {
  const mr = useShop((s) => s.mr);
  return (en, local) => (mr && local ? local : en);
}
export function trackConfig(id) {
  return { headers: { "X-Tracking": read("track-" + id, "") } };
}
export async function download(url, name, config = {}, print = false) {
  const blob = (await api.get(url, { ...config, responseType: "blob" })).data,
    href = URL.createObjectURL(blob);
  if (print) {
    let f = document.createElement("iframe");
    f.style.display = "none";
    f.src = href;
    f.onload = () => f.contentWindow.print();
    document.body.append(f);
    setTimeout(() => f.remove(), 120000);
  } else {
    let a = document.createElement("a");
    a.href = href;
    a.download = name;
    a.click();
  }
  setTimeout(() => URL.revokeObjectURL(href), 120000);
}

export function signIn(then = () => {}) {
  set({ auth: { then } });
}
export const flush = async () => {
  await sync;
  if (sessionStorage.getItem("pending-" + state().user.id + "-cart"))
    await profile(true);
};
export function buyNow(nav, v, qty) {
  const go = () =>
    nav("/checkout?buy=" + encodeURIComponent(v.sku) + "&qty=" + qty);
  if (!state().user) return signIn(go);
  go();
}
