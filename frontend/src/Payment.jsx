import { useState, useEffect } from "react";
import {
  Banknote,
  CreditCard,
  QrCode,
  LoaderCircle,
  Smartphone,
} from "lucide-react";
import { methods } from "../../shared";
import { money } from "./store";
function Upi() {
  const [app, setApp] = useState("Google Pay"),
    [qr, setQR] = useState("");
  useEffect(() => {
    if (app === "Demo QR")
      import("qrcode")
        .then(({ default: QR }) =>
          QR.toDataURL(
            "GEETAI GROCERIES DEMONSTRATION ONLY - THIS IS NOT A PAYMENT REQUEST",
            { width: 180 },
          ),
        )
        .then(setQR);
  }, [app]);
  return (
    <div className="stack">
      <div className="upiApps">
        {[
          "Google Pay",
          "PhonePe",
          "Paytm",
          "Other UPI Apps",
          "Enter UPI ID",
          "Demo QR",
        ].map((x) => (
          <button key={x} aria-pressed={app === x} onClick={() => setApp(x)}>
            {x === "Demo QR" && <QrCode size={17} />}
            {x}
          </button>
        ))}
      </div>
      {app === "Demo QR" ? (
        <div className="center">
          <img src={qr || undefined} alt="Non-payable QR for demonstration" />
          <small>Non-payable demonstration QR</small>
        </div>
      ) : app === "Enter UPI ID" ? (
        <label className="field">
          Enter UPI ID
          <input placeholder="demo@geetai" autoComplete="off" />
          <small>Use a sample ID only. It stays on this screen.</small>
        </label>
      ) : (
        <small>{app} simulation · No app will open.</small>
      )}
    </div>
  );
}
function Card() {
  return (
    <div className="fields">
      {Object.entries({
        "Card number": "0000 0000 0000 0000",
        "Cardholder name": "DEMO CUSTOMER",
        "Expiry date": "12 / 30",
        CVV: "000",
      }).map(([k, v]) => (
        <label className="field" key={k}>
          {k}
          <input value={v} readOnly autoComplete="off" />
        </label>
      ))}
      <small>Fictional test card · Read-only</small>
    </div>
  );
}
export function Payment({ method, choose, rule, busy, fail, pay, disabled }) {
  return (
    <div className="stack payment">
      <b className="tag">Demo Payment Mode</b>
      {Object.entries({ UPI: Smartphone, Card: CreditCard, COD: Banknote }).map(
        ([m, Icon]) => (
          <div
            key={m}
            className={"payOption " + (m === method ? "picked" : "")}
          >
            <label className="row">
              <input
                type="radio"
                name="payment"
                value={m}
                checked={method === m}
                disabled={busy || (m === "COD" && rule?.cod === false)}
                onChange={() => choose(m)}
              />
              <Icon />
              {methods[m]}
              {m === "COD" &&
                (rule?.cod === false
                  ? " · Unavailable"
                  : " · +" + money(rule?.codCharge ?? 10))}
            </label>
            {method === m &&
              (m === "UPI" ? (
                <Upi />
              ) : m === "Card" ? (
                <Card />
              ) : (
                <p>
                  An additional {money(rule?.codCharge ?? 10)} handling charge
                  applies to Cash on Delivery orders.
                </p>
              ))}
          </div>
        ),
      )}
      {method !== "COD" && (
        <div className="between">
          <button
            className="btn outline"
            disabled={busy || disabled}
            onClick={pay}
          >
            {method === "UPI" ? "Simulate Payment" : "Pay Now"}
          </button>
          <button className="link" onClick={fail} disabled={busy}>
            Simulate failure
          </button>
        </div>
      )}
      {busy && (
        <div className="processing" role="status">
          <LoaderCircle className="animate-spin" />
          Processing your demo order…
        </div>
      )}
    </div>
  );
}
