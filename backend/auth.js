import { accountChoices } from "../shared.js";
import { z } from "zod";
import { randomUUID, randomBytes, scryptSync } from "node:crypto";
import { auth, check, demo, get, save, transaction } from "./db.js";
const tokens = new Map();
export async function identify(req, res, next) {
  const token = req.headers.authorization?.split(" ")[1];
  if (token) {
    let uid;
    if (demo) {
      const s = tokens.get(token);
      if (s?.expires > Date.now()) uid = s.id;
    } else
      try {
        uid = (await auth.verifyIdToken(token, true)).uid;
      } catch {}
    check(uid, "Sign in again", 401);
    req.uid = uid;
    const role = await get("admins", uid);
    req.admin = role?.enabled && role.role === "admin";
  }
  next();
}
export function signed(req, res, next) {
  check(req.uid, "Please sign in", 401);
  next();
}
export function admin(req, res, next) {
  check(req.admin, "Administrator access required", 403);
  next();
}
const login = z.object({
  name: z.string().max(100).optional(),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(128),
});
export async function demoLogin(req, res) {
  const action = z
    .enum(["login", "register", "admin", "logout", "google", "otp"])
    .parse(req.params.action);
  if (action === "logout") {
    tokens.delete(req.headers.authorization?.split(" ")[1]);
    return res.json({});
  }
  let uid = "demo-admin";
  if (action === "admin") {
    await save("admins", { id: uid, role: "admin", enabled: true });
    await save("users", {
      id: uid,
      email: "admin@example.invalid",
      name: "Demo admin",
    });
  } else if (action === "google" || action === "otp") {
    let profile;
    if (action === "otp") {
      const phone = z
        .string()
        .regex(/^[6-9]\d{9}$/)
        .parse(req.body.phone);
      check(req.body.otp === "123456", "Incorrect OTP. Please try again.");
      profile = {
        id: "mobile-" + phone,
        name: "Shopper " + phone.slice(-4),
        phone,
        email: "",
      };
    } else {
      const account = accountChoices.find((a) => a.id === req.body.account);
      check(account, "Choose a sample account");
      profile = { ...account, id: "google-" + account.id };
    }
    uid = profile.id;
    await transaction(async (t) => {
      if (!(await t.get("users", uid)))
        t.put("users", { ...profile, addresses: [] });
    });
  } else {
    let { name, email, password } = login.parse(req.body);
    uid = await transaction(async (t) => {
      let user = (await t.list("credentials", "email", email))[0];
      if (action === "register") {
        check(!user, "Email already registered");
        const id = randomUUID();
        t.put("credentials", {
          id,
          email,
          hash: scryptSync(password, id, 64).toString("hex"),
        });
        t.put("users", { id, email, name: name || email });
        return id;
      }
      check(
        user && scryptSync(password, user.id, 64).toString("hex") === user.hash,
        "Incorrect email or password",
      );
      return user.id;
    });
  }
  const token = randomBytes(32).toString("hex");
  tokens.set(token, { id: uid, expires: Date.now() + 86400000 });
  res.json({ token });
}
export async function me(req, res) {
  let id = req.uid,
    user = await get("users", id);
  if (!user && !demo) {
    const u = await auth.getUser(id);
    user = await save("users", {
      id,
      name: u.displayName || "",
      email: u.email || "",
    });
  }
  res.json({
    ...user,
    admin: !!req.admin,
    cart: (await get("carts", id))?.items || [],
    wish: (await get("wishlists", id))?.items || [],
    orders: await req.orders(),
  });
}

export function resetSessions() {
  for (const [key, s] of tokens) if (s.id !== "demo-admin") tokens.delete(key);
}
