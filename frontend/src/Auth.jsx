import { useEffect, useState, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  ChevronDown,
  ChevronRight,
  UserRound,
  Smartphone,
  ShoppingBag,
  Heart,
  LogOut,
  MapPin,
  ArrowLeft,
  ShieldCheck,
} from "lucide-react";
import { accountChoices } from "../../shared";
import {
  useShop,
  login,
  logout,
  set,
  signIn,
  toast,
  run,
  state,
} from "./store";
import { Logo, Modal } from "./common";
import { Login } from "./Account";
export const protectedPath = (path) =>
  /^\/(cart|checkout|wishlist|account|orders|addresses|track|success)(\/|$)/.test(
    path,
  );
export function Access({ children }) {
  const { user, auth, demo } = useShop(),
    nav = useNavigate(),
    loc = useLocation(),
    blocked = !user && protectedPath(loc.pathname);
  const close = () => {
    set({ auth: null });
    if (blocked) nav("/", { replace: true });
  };
  return (
    <div
      onClickCapture={(e) => {
        const a = e.target.closest("a");
        if (user || !a || !protectedPath(a.pathname) || e.ctrlKey || e.metaKey)
          return;
        e.preventDefault();
        e.stopPropagation();
        signIn(() => nav(a.pathname + a.search));
      }}
    >
      {children}
      {(auth || blocked) && (
        <Modal close={close}>
          {demo ? (
            <DemoLogin
              done={() => {
                set({ auth: null });
                auth?.then();
              }}
            />
          ) : (
            <Login />
          )}
        </Modal>
      )}
    </div>
  );
}
function DemoLogin({ done }) {
  const [mode, M] = useState("start"),
    [phone, P] = useState(""),
    [digits, D] = useState(Array(6).fill("")),
    [wait, W] = useState(0),
    [error, E] = useState(""),
    [busy, B] = useState(false);
  const refs = useRef([]);
  useEffect(() => {
    if (wait) {
      let i = setTimeout(() => W((w) => w - 1), 1000);
      return () => clearTimeout(i);
    }
  }, [wait]);
  function send() {
    E("");
    M("otp");
    D(Array(6).fill(""));
    W(30);
    requestAnimationFrame(() => refs.current[0]?.focus());
  }
  async function enter(action, body) {
    if (busy) return;
    B(true);
    E("");
    try {
      const u = await login(action, body);
      toast("Signed in as " + u.name);
      done();
    } catch (e) {
      E(e.response?.data?.error || "Could not sign in. Try again.");
    } finally {
      B(false);
    }
  }
  function fill(i, text) {
    const parts = text
      .replace(/\D/g, "")
      .slice(0, 6 - i)
      .split("");
    const next = [...digits];
    next[i] = "";
    parts.forEach((x, j) => (next[i + j] = x));
    D(next);
    E("");
    refs.current[Math.min(i + parts.length, 5)]?.focus();
  }
  return (
    <div className="signin stack">
      <div className="center">
        <Logo />
        <h2>
          {mode === "google"
            ? "Choose an account"
            : mode === "otp"
              ? "Verify your mobile"
              : "Welcome to Geetai"}
        </h2>
        <p>
          {mode === "google"
            ? "Select a sample Gmail account to continue."
            : mode === "otp"
              ? "Demo verification for +91 " + phone
              : "Sign in to shop, save favourites and track orders."}
        </p>
      </div>
      {mode === "start" ? (
        <>
          <button
            className="googleOption"
            disabled={busy}
            onClick={() => M("google")}
          >
            <b aria-hidden="true">G</b>Continue with Google
          </button>
          <div className="or">or</div>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <label className="field">
              Mobile number
              <div className="phoneInput">
                <b>+91</b>
                <input
                  type="tel"
                  autoComplete="tel-national"
                  placeholder="10-digit mobile number"
                  pattern="[6-9][0-9]{9}"
                  value={phone}
                  required
                  maxLength="10"
                  onChange={(e) => P(e.target.value.replace(/\D/g, ""))}
                />
              </div>
            </label>
            <button className="btn" disabled={wait > 0}>
              <Smartphone />
              {wait ? "Resend in " + wait + "s" : "Continue with OTP"}
            </button>
            {wait > 0 && (
              <button type="button" className="link" onClick={() => M("otp")}>
                Enter code
              </button>
            )}
          </form>
        </>
      ) : mode === "google" ? (
        accountChoices.map((a) => (
          <button
            className="accountChoice"
            disabled={busy}
            key={a.id}
            onClick={() => enter("google", { account: a.id })}
          >
            <span>{a.name[0]}</span>
            <div>
              <b>{a.name}</b>
              <small>{a.email}</small>
            </div>
            <ChevronRight />
          </button>
        ))
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            enter("otp", { phone, otp: digits.join("") });
          }}
        >
          <strong className="hint">Demo OTP · 123456</strong>
          <div className="otp">
            {digits.map((v, i) => (
              <input
                key={i}
                aria-label={"OTP digit " + (i + 1)}
                ref={(el) => (refs.current[i] = el)}
                value={v}
                inputMode="numeric"
                autoComplete="off"
                onFocus={(e) => e.target.select()}
                onPaste={(e) => {
                  e.preventDefault();
                  fill(i, e.clipboardData.getData("text"));
                }}
                onChange={(e) => fill(i, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Backspace" && !v) refs.current[i - 1]?.focus();
                }}
              />
            ))}
          </div>
          <button className="btn" disabled={busy || digits.includes("")}>
            Verify & continue
          </button>
          <button
            type="button"
            className="link"
            disabled={!!wait}
            onClick={send}
          >
            {wait ? "Resend in " + wait + "s" : "Resend OTP"}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {mode !== "start" && (
        <button
          className="link"
          onClick={() => {
            M("start");
            E("");
          }}
        >
          <ArrowLeft />
          Back to sign in
        </button>
      )}
      <small className="row">
        <ShieldCheck size={18} />
        Demo only · No passwords or real SMS
      </small>
    </div>
  );
}
export function CustomerMenu({ mobile = false }) {
  const { user, mr } = useShop(),
    nav = useNavigate(),
    [open, O] = useState(false),
    ref = useRef();
  useEffect(() => {
    function hide(e) {
      if (!ref.current?.contains(e.target)) O(false);
    }
    document.addEventListener("pointerdown", hide);
    return () => document.removeEventListener("pointerdown", hide);
  }, []);
  return (
    <div
      className={"customerMenu " + (mobile ? "mobileAccount" : "")}
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === "Escape") O(false);
      }}
    >
      <button aria-expanded={open} onClick={() => (user ? O(!open) : signIn())}>
        <UserRound />
        <span>{user ? user.name.split(" ")[0] : mr ? "लॉगिन" : "Login"}</span>
        {user && !mobile && <ChevronDown size={14} />}
      </button>
      {open && user && (
        <div className="accountLinks" onClick={() => O(false)}>
          {[
            ["account", "My Profile", UserRound],
            ["orders", "My Orders", ShoppingBag],
            ["wishlist", "My Wishlist", Heart],
            ["addresses", "Saved Addresses", MapPin],
          ].map(([path, label, Icon]) => (
            <Link key={path} to={"/" + path}>
              <Icon />
              {label}
            </Link>
          ))}
          <button
            onClick={run(async () => {
              await logout();
              nav("/");
            })}
          >
            <LogOut />
            Logout
          </button>
        </div>
      )}
    </div>
  );
}
