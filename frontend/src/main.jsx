import { Access, protectedPath } from "./Auth";
import { History } from "./Tracking";
import { Addresses } from "./Addresses";
import { useEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { motion, MotionConfig } from "framer-motion";
import { useShop, init, set, refresh, problem } from "./store";
import { Header, Footer, Intro } from "./Layout";
import { Empty } from "./common";
import { Home, Shop, Product } from "./Catalog";
import { Cart } from "./Checkout";
import { Order } from "./Tracking";
import { Account, Info, Login } from "./Account";
import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/playfair-display/wght.css";
import "@fontsource-variable/playfair-display/wght-italic.css";
import "@fontsource/noto-sans-devanagari/devanagari-400.css";
import "./style.css";
import "./responsive.css";
import "./shopping.css";
const Admin = lazy(() => import("./Admin"));
function App() {
  const { loading, failure, message, user, mr, settings } = useShop(),
    loc = useLocation(),
    admin = loc.pathname.startsWith("/admin");
  useEffect(() => {
    window.scrollTo(0, 0);
    if (!loc.pathname.startsWith("/product/"))
      document.title =
        (admin ? "Admin | " : "") +
        settings.name +
        " | Dry Fruits, Spices & Pulses";
  }, [loc.pathname, settings.name]);
  useEffect(() => {
    document.documentElement.lang = mr ? "mr" : "en";
    document.querySelector("link[rel=icon]").href = settings.logo;
  }, [mr, settings.logo]);
  if (failure)
    return (
      <div className="empty">
        <h2>Unable to load the shop</h2>
        <p>{failure}</p>
        <button className="btn" onClick={() => location.reload()}>
          Try again
        </button>
      </div>
    );
  if (loading)
    return (
      <div className="loading">
        <img src="/logo.svg" alt="Geetai Groceries" />
      </div>
    );
  return (
    <MotionConfig reducedMotion="user">
      {message && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
      {admin ? (
        user?.admin ? (
          <Suspense fallback={<div className="skeleton" />}>
            <Admin />
          </Suspense>
        ) : (
          <Login admin />
        )
      ) : (
        <>
          <Access>
            <Intro />
            <Header />
            <motion.main
              key={loc.pathname}
              initial={{
                opacity: 0.65,
              }}
              animate={{
                opacity: 1,
              }}
              transition={{
                duration: 0.23,
              }}
            >
              {!user && protectedPath(loc.pathname) ? (
                <Home />
              ) : (
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/shop/:category?" element={<Shop />} />
                  <Route path="/product/:id" element={<Product />} />
                  <Route path="/wishlist" element={<Shop wishlist />} />
                  <Route path="/account" element={<Account />} />
                  <Route path="/cart" element={<Cart />} />
                  <Route path="/checkout" element={<Cart checkout />} />
                  <Route path="/success/:id" element={<Order success />} />
                  <Route path="/track" element={<History />} />
                  <Route path="/track/:id" element={<Order />} />
                  {["contact", "about", "wholesale"].map((k) => (
                    <Route key={k} path={"/" + k} element={<Info kind={k} />} />
                  ))}
                  <Route path="/policy/:policy" element={<Info />} />
                  <Route
                    path="*"
                    element={<Empty title="404 · Page not found" />}
                  />
                  <Route path="/orders" element={<History />} />
                  <Route path="/addresses" element={<Addresses />} />
                  <Route path="/orders/:id" element={<Order details />} />
                </Routes>
              )}
            </motion.main>
            <Footer />
          </Access>
        </>
      )}
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
if ("BroadcastChannel" in window) {
  const channel = new BroadcastChannel("geetai-demo");
  channel.onmessage = (event) => {
    if (event.data === "reset") {
      delete sessionStorage.demo;
      location.reload();
    } else if (event.data === "catalog") refresh().catch(problem);
  };
}
init().catch((e) =>
  set({
    failure: e.message,
  }),
);
