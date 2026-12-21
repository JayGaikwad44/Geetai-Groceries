import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";
import { demo, env, get, transaction, list, check } from "./db.js";
import { queue, stopped, transition } from "./orders.js";
export const mock = () =>
  demo ||
  ![
    "WA_PHONE_ID",
    "WA_TOKEN",
    "WA_TEMPLATE",
    "WA_VERSION",
    "WA_VERIFY_TOKEN",
    "WA_APP_SECRET",
  ].every((k) => env[k]);
export function verify(secret, body, sig) {
  check(
    secret &&
      typeof sig === "string" &&
      /^[a-f0-9]{64}$/.test(sig) &&
      timingSafeEqual(
        createHmac("sha256", secret).update(body).digest(),
        Buffer.from(sig, "hex"),
      ),
    "Invalid signature",
    403,
  );
}
async function razor(path, body) {
  const r = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization:
        "Basic " +
        Buffer.from(
          env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET,
        ).toString("base64"),
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000),
  });
  check(r.ok, "Payment service unavailable. Try again.", 502);
  return r.json();
}
const paise = (o) => Math.round(o.total * 100);
export async function begin(req, res) {
  let o = req.order;
  check(
    o.method === "Online" && o.payment !== "Paid" && !stopped(o.status),
    "Payment closed",
  );
  if (demo) return res.json({ demo: true });
  const p = await transaction(async (t) => {
    const p = await t.get("payments", o.id);
    if (p.gateway) return p;
    check(!p.lock || Date.now() > p.lock, "Payment already starting");
    t.put("payments", { ...p, lock: Date.now() + 30000 });
    return p;
  });
  if (!p.gateway) {
    const r = await razor("orders", {
      amount: paise(o),
      currency: "INR",
      receipt: o.id,
      notes: { storeOrder: o.id },
    });
    await transaction(async (t) =>
      t.put("payments", { ...(await t.get("payments", o.id)), gateway: r.id }),
    );
    p.gateway = r.id;
  }
  res.json({
    key: env.RAZORPAY_KEY_ID,
    order_id: p.gateway,
    amount: paise(o),
    currency: "INR",
  });
}
async function settle(id, entity) {
  return transaction(async (t) => {
    let o = await t.get("orders", id),
      p = await t.get("payments", id);
    check(
      o?.method === "Online" &&
        p &&
        entity.amount === paise(o) &&
        entity.currency === "INR" &&
        (demo || p.gateway === entity.order_id),
      "Payment mismatch",
    );
    if (p.paymentId) return o;
    if (entity.status === "captured") {
      p.paymentId = entity.id;
      o.payment = stopped(o.status) ? "Refund Pending" : "Paid";
      if (o.payment === "Paid") queue(t, o);
    } else if (entity.status === "failed") o.payment = "Failed";
    t.put("payments", { ...p, status: o.payment });
    return t.put("orders", o);
  });
}
export async function finish(req, res) {
  let o = req.order,
    b = req.body;
  if (demo)
    return res.json(
      await settle(o.id, {
        id: "demo-" + o.id,
        status: b.success === true ? "captured" : "failed",
        amount: paise(o),
        currency: "INR",
      }),
    );
  const p = await get("payments", o.id);
  check(
    p.gateway && /^pay_[a-zA-Z0-9]+$/.test(b.razorpay_payment_id),
    "Missing gateway details",
  );
  verify(
    env.RAZORPAY_KEY_SECRET,
    p.gateway + "|" + b.razorpay_payment_id,
    b.razorpay_signature,
  );
  const e = await razor("payments/" + b.razorpay_payment_id);
  res.json(await settle(o.id, e));
}
export async function razorHook(req, res) {
  check(!demo, "Disabled", 404);
  verify(
    env.RAZORPAY_WEBHOOK_SECRET,
    req.raw,
    req.headers["x-razorpay-signature"],
  );
  const e = req.body.payload?.payment?.entity;
  if (
    e?.order_id &&
    ["payment.captured", "payment.failed", "order.paid"].includes(
      req.body.event,
    )
  ) {
    const p = (await list("payments", "gateway", e.order_id))[0];
    if (p) await settle(p.id, e);
  }
  res.sendStatus(200);
}
function values(o, status) {
  return [
    o.customer.name,
    o.id,
    status,
    String(o.total),
    o.method,
    o.eta || "To be confirmed",
    (env.PUBLIC_URL || "http://127.0.0.1:4000") +
      "/track/" +
      o.id +
      "#" +
      o.tracking,
  ];
}
export async function resend(req, res) {
  const o = req.order,
    s = await get("settings", "shop");
  check(
    o.customer.consent && s.notifications,
    "Notifications disabled or consent missing",
  );
  const [name, id, status, total, method, eta, url] = values(o, o.status);
  const manual = mock() || req.body.manual === true;
  await transaction((t) => {
    t.log("auditLogs", {
      actor: req.uid,
      order: id,
      action: "Notification requested",
    });
    t.put("notifications", {
      id: randomUUID(),
      order: id,
      status,
      state: manual ? "Manual draft (unsent)" : "queued",
      attempts: 0,
    });
  });
  res.json(
    manual
      ? {
          url:
            "https://wa.me/91" +
            (o.customer.whatsapp || o.customer.phone) +
            "?text=" +
            encodeURIComponent(
              "Hello " +
                name +
                ", " +
                s.name +
                " order " +
                id +
                " — " +
                status +
                ". ₹" +
                total +
                " • " +
                method +
                " • " +
                eta +
                " " +
                url,
            ),
        }
      : {},
  );
}
async function dispatch(id) {
  const task = await transaction(async (t) => {
    const n = await t.get("notifications", id);
    if (n?.state !== "queued" || n.next > Date.now()) return;
    const o = await t.get("orders", n.order),
      s = await t.get("settings", "shop");
    if (
      !o?.customer.consent ||
      !s.notifications ||
      mock() ||
      (n.status !== o.status && n.attempts > 0)
    ) {
      t.put("notifications", {
        ...n,
        state: !s.notifications
          ? "Disabled"
          : mock()
            ? "Mock • not sent"
            : "Skipped",
      });
      return;
    }
    t.put("notifications", {
      ...n,
      state: "sending",
      attempts: n.attempts + 1,
    });
    return { o, n };
  });
  if (!task) return;
  const { o, n } = task;
  try {
    const r = await fetch(
      "https://graph.facebook.com/" +
        env.WA_VERSION +
        "/" +
        env.WA_PHONE_ID +
        "/messages",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + env.WA_TOKEN,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: "91" + (o.customer.whatsapp || o.customer.phone),
          type: "template",
          template: {
            name: env.WA_TEMPLATE,
            language: { code: env.WA_LANGUAGE || "en" },
            components: [
              {
                type: "body",
                parameters: values(o, n.status).map((text) => ({
                  type: "text",
                  text,
                })),
              },
            ],
          },
        }),
      },
    );
    const messageId = (await r.json()).messages?.[0]?.id;
    if (!r.ok || !messageId) throw Error();
    await transaction(async (t) =>
      t.put("notifications", {
        ...(await t.get("notifications", id)),
        state: "accepted",
        messageId,
      }),
    );
  } catch {
    await retry(id);
  }
}
async function retry(id) {
  await transaction(async (t) => {
    const n = await t.get("notifications", id);
    if (["delivered", "read", "queued", "failed"].includes(n.state)) return;
    t.put("notifications", {
      ...n,
      state: n.attempts >= 3 ? "failed" : "queued",
      next: Date.now() + 30000 * 2 ** n.attempts,
    });
  });
}
export async function waHook(req, res) {
  check(!mock(), "Disabled", 404);
  verify(
    env.WA_APP_SECRET,
    req.raw,
    req.headers["x-hub-signature-256"]?.replace(/^sha256=/, ""),
  );
  for (const entry of req.body.entry || [])
    for (const change of entry.changes || [])
      for (const s of change.value.statuses || []) {
        const n = (await list("notifications", "messageId", s.id))[0];
        if (!n) continue;
        if (s.status === "failed") await retry(n.id);
        else
          await transaction(async (t) => {
            const current = await t.get("notifications", n.id),
              states = ["accepted", "sent", "delivered", "read"];
            if (
              current.messageId === s.id &&
              states.indexOf(current.state) < states.indexOf(s.status)
            )
              t.put("notifications", { ...current, state: s.status });
          });
      }
  res.sendStatus(200);
}
export async function work() {
  for (const n of (await list("notifications", "state", "queued")).sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt),
  ))
    if (!(n.next > Date.now())) await dispatch(n.id);
}
export async function expire() {
  for (const o of await list("orders", "status", "Pending Confirmation"))
    if (
      o.method === "Online" &&
      o.payment !== "Paid" &&
      Date.now() - Date.parse(o.createdAt) > 1800000
    )
      await transition(
        o.id,
        "Cancelled",
        "Payment window expired",
        "expiry",
      ).catch(() => {});
}
