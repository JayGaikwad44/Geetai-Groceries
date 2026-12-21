import { useState, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  api,
  useShop,
  useLang,
  login,
  logout,
  profile,
  run,
  toast,
  add,
  findPack,
  problem,
  money,
  date,
} from "./store";
import { Field, Logo } from "./common";
export function Login({ admin }) {
  const [mode, setMode] = useState("login"),
    [busy, setBusy] = useState(false),
    { demo, user } = useShop(),
    nav = useNavigate(),
    t = useLang();
  if (admin && demo)
    return (
      <div className="auth">
        <div className="panel center">
          <Logo />
          <h2>Store admin</h2>
          <p>Local demonstration · Simulated payments and notifications</p>
          <button
            className="btn"
            onClick={run(async () => {
              await login("admin", {});
              nav("/admin");
            })}
          >
            Open demo admin
          </button>
          <a href="/" className="link">
            Back to store
          </a>
        </div>
      </div>
    );
  const submit = run(async (action, data) => {
    setBusy(true);
    try {
      const u = await login(action, data);
      if (!u) return;
      if (admin && !u.admin) {
        await logout();
        toast("This account does not have administrator access.");
        return;
      }
      if (admin) nav("/admin");
    } finally {
      setBusy(false);
    }
  });
  const label = admin
    ? "Admin Login"
    : mode === "register"
      ? t("Create account", "खाते तयार करा")
      : mode === "forgot"
        ? t("Reset password", "पासवर्ड बदला")
        : t("Sign in", "लॉगिन");
  return (
    <div className="auth">
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          submit(mode, Object.fromEntries(new FormData(e.target)));
        }}
      >
        <Logo />
        <h2>{label}</h2>
        {mode === "register" && (
          <Field label={t("Full name", "पूर्ण नाव")} name="name" required />
        )}
        <Field label={t("Email", "ईमेल")} name="email" type="email" required />
        {mode !== "forgot" && (
          <Field
            label={t("Password", "पासवर्ड")}
            name="password"
            type="password"
            minLength={8}
            required
          />
        )}
        <button disabled={busy} className="btn">
          {label}
        </button>
        {!demo && (
          <button
            type="button"
            className="btn outline"
            onClick={() => submit("google")}
          >
            Continue with Google
          </button>
        )}
        {admin && demo && (
          <button
            type="button"
            className="btn outline"
            onClick={() => submit("admin")}
          >
            Open demo admin
          </button>
        )}
        {!admin && (
          <div className="between">
            <button
              type="button"
              className="link"
              onClick={() => setMode(mode === "login" ? "register" : "login")}
            >
              {mode === "login"
                ? t("Register", "नोंदणी")
                : t("Sign in", "लॉगिन")}
            </button>
            {mode === "login" && !demo && (
              <button
                type="button"
                className="link"
                onClick={() => setMode("forgot")}
              >
                {t("Forgot password?", "पासवर्ड विसरलात?")}
              </button>
            )}
          </div>
        )}
        {demo && (
          <small>
            Local demo · Use a test email and password. Google sign-in and email
            reset require Firebase.
          </small>
        )}
        <Link className="link" to={admin ? "/" : "/admin/login"}>
          {admin ? "Back to store" : "Admin login"}
        </Link>
      </form>
    </div>
  );
}
export function Account() {
  const { user } = useShop();
  const nav = useNavigate();
  return (
    <div className="wrap page stack accountPage">
      <h2>My Profile</h2>
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          const name = e.target.full.value;
          run(async () => {
            await api.put("/me", { name });
            await profile();
            toast("Profile saved");
          })();
        }}
      >
        <Field
          label="Full name"
          name="full"
          defaultValue={user.name}
          required
          minLength="2"
        />
        <p>{user.email || "+91 " + user.phone}</p>
        <button className="btn">Save changes</button>
      </form>
      <div className="panel stack">
        <Link to="/orders" className="link">
          My Orders
        </Link>
        <Link to="/addresses" className="link">
          Saved Addresses
        </Link>
        <Link to="/wishlist" className="link">
          My Wishlist
        </Link>
        <button
          className="link"
          onClick={run(async () => {
            await logout();
            nav("/");
          })}
        >
          Logout
        </button>
      </div>
    </div>
  );
}
export function Info({ kind }) {
  const t = useLang();
  const { settings: s, demo } = useShop(),
    { policy } = useParams(),
    [done, setDone] = useState(false),
    w = kind === "wholesale";
  if (policy)
    return (
      <div className="wrap page">
        <h2>
          {policy === "refund" ? "Refund & cancellation" : policy + " policy"}
        </h2>
        <p className="pre">
          {s[policy] ||
            "This policy has not been published. Please contact the store for details."}
        </p>
        <Link className="link" to="/contact">
          Contact us
        </Link>
      </div>
    );
  return (
    <div className="wrap page story">
      <img src={kind === "about" ? "/hero0.webp" : "/hero1.webp"} />
      <div className="stack">
        <h2>
          {kind === "about"
            ? "About " + s.name
            : w
              ? t("Wholesale enquiry", "घाऊक चौकशी")
              : t("Contact us", "संपर्क")}
        </h2>
        {kind === "about" ? (
          <>
            <p className="pre">{s.about}</p>
            <Link className="btn" to="/shop">
              Shop all
            </Link>
          </>
        ) : (
          <>
            <p>
              {w
                ? "Request bulk pricing for your shop, kitchen or next event."
                : [s.address, s.phone, s.email, s.hours]
                    .filter(Boolean)
                    .join(" · ")}
            </p>
            {done ? (
              <h3>Thank you. Your enquiry has been saved.</h3>
            ) : (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  let data = Object.fromEntries(new FormData(e.target));
                  run(async () => {
                    await api.post("/enquiries", {
                      kind,
                      ...data,
                    });
                    setDone(true);
                  })();
                }}
              >
                <Field label={t("Name", "नाव")} name="name" required />
                {w && (
                  <Field
                    label={t("Business", "व्यवसाय")}
                    name="business"
                    required
                  />
                )}
                <Field
                  label={t("Mobile number", "मोबाईल क्रमांक")}
                  name="phone"
                  pattern="[6-9][0-9]{9}"
                  required
                />
                <Field label={t("Email", "ईमेल")} name="email" type="email" />
                <Field
                  type="textarea"
                  label={
                    w
                      ? t("Products and quantities", "उत्पादने आणि प्रमाण")
                      : t("Message", "संदेश")
                  }
                  name="message"
                  minLength={4}
                  required
                />
                <button className="btn">
                  {w
                    ? t("Request Bulk Pricing", "घाऊक दर विचारा")
                    : t("Send message", "संदेश पाठवा")}
                </button>
                {demo && <small>Demo · Stored locally only</small>}
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
