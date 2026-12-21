import { upgrade } from "./migrate.js";
import "dotenv/config";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { sample, stamp } from "./sample.js";
export const env = process.env,
  demo = (env.STORE_MODE || "demo") === "demo";
if (
  (demo && env.NODE_ENV === "production") ||
  !["demo", "firebase"].includes(env.STORE_MODE || "demo")
)
  throw Error("Set STORE_MODE=firebase before production");
export function check(ok, message = "Invalid request", status = 400) {
  if (!ok) throw Object.assign(Error(message), { status });
}
export const valid = (id) =>
  typeof id === "string" &&
  /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,127}$/.test(id) &&
  !Object.hasOwn(Object.prototype, id) &&
  !/^__.*__$/.test(id);
export const dir = env.DEMO_DIR || "backend/data";
const path = dir + "/store.json";
let db,
  local,
  queue = Promise.resolve();
export let auth, bucket;
if (demo) {
  fs.mkdirSync(dir + "/uploads", { recursive: true });
  local = fs.existsSync(path) ? JSON.parse(fs.readFileSync(path)) : sample();
  if (local.version !== 2) {
    if (fs.existsSync(path) && !fs.existsSync(path + ".v1-backup"))
      fs.copyFileSync(path, path + ".v1-backup");
    commitLocal(upgrade(local));
  }
} else {
  const { initializeApp, applicationDefault } =
    await import("firebase-admin/app");
  const { getFirestore } = await import("firebase-admin/firestore");
  const { getAuth } = await import("firebase-admin/auth");
  const { getStorage } = await import("firebase-admin/storage");
  check(
    env.FIREBASE_API_KEY &&
      env.FIREBASE_AUTH_DOMAIN &&
      env.FIREBASE_APP_ID &&
      env.FIREBASE_PROJECT_ID &&
      env.FIREBASE_STORAGE_BUCKET &&
      env.PUBLIC_URL?.startsWith("https://"),
    "Firebase and PUBLIC_URL configuration required",
  );
  initializeApp({
    projectId: env.FIREBASE_PROJECT_ID,
    storageBucket: env.FIREBASE_STORAGE_BUCKET,
    credential: applicationDefault(),
  });
  db = getFirestore();
  auth = getAuth();
  bucket = getStorage().bucket();
}
// Buffer writes until all transactional reads complete. Demo commits via atomic rename.
function adapter(tx, changes = new Map()) {
  const get = async (k, id) => {
    check(valid(id), "Invalid identifier");
    const key = k + "/" + id;
    if (changes.has(key)) return structuredClone(changes.get(key));
    return demo
      ? structuredClone(local[k]?.[id])
      : (await (tx ? tx.get(db.doc(key)) : db.doc(key).get())).data();
  };
  const list = async (k, field, value) => {
    if (demo)
      return structuredClone(
        Object.values(local[k] || {}).filter(
          (x) => !field || x[field] === value,
        ),
      );
    let q = db.collection(k);
    if (field) q = q.where(field, "==", value);
    return (await (tx ? tx.get(q) : q.get())).docs.map((d) => d.data());
  };
  function put(k, d) {
    check(valid(d.id), "Invalid identifier");
    let now = stamp(),
      obj = { createdAt: now, ...d, updatedAt: now };
    changes.set(k + "/" + d.id, obj);
    return obj;
  }
  return { get, list, put, log: (k, d) => put(k, { ...d, id: randomUUID() }) };
}
export const { get, list } = adapter();
export async function transaction(fn) {
  if (!demo)
    return db.runTransaction(async (tx) => {
      const writes = new Map(),
        result = await fn(adapter(tx, writes));
      for (const [key, data] of writes) tx.set(db.doc(key), data);
      return result;
    });
  let run = queue.then(async () => {
    const changes = new Map(),
      result = await fn(adapter(null, changes));
    if (changes.size) {
      let next = structuredClone(local);
      for (let [key, row] of changes) {
        const [k, id] = key.split("/");
        (next[k] ??= {})[id] = row;
      }
      commitLocal(next);
    }
    return result;
  });
  queue = run.catch(() => {});
  return run;
}
export const save = (k, row) => transaction((t) => t.put(k, row));

function commitLocal(next) {
  fs.writeFileSync(path + ".tmp", JSON.stringify(next));
  fs.renameSync(path + ".tmp", path);
  local = next;
}
export async function resetDemo() {
  check(demo, "Unavailable", 404);
  const result = queue.then(() => {
    const next = upgrade(sample());
    next.admins = local.admins;
    next.users["demo-admin"] = local.users["demo-admin"];
    commitLocal(next);
  });
  queue = result.catch(() => {});
  await result;
}
