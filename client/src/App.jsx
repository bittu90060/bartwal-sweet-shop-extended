import React, {
  useEffect,
  lazy,
  Suspense,
} from "react";

import {
  Routes,
  Route,
} from "react-router-dom";

import { useSelector } from "react-redux";

import { restore } from "./api";

import useCart from "./hooks/useCart";

// ========================================
// GLOBAL COMPONENTS
// ========================================

import Navbar from "./components/Navbar";
import Footer from "./components/Footer";

// ========================================
// LAZY LOADED CUSTOMER PAGES
// ========================================

const Auth = lazy(() => import("./Auth"));

const Home = lazy(() => import("./pages/Home"));

const Shop = lazy(() => import("./pages/Shop"));

const Product = lazy(() => import("./pages/Product"));

const Cart = lazy(() => import("./pages/Cart"));

const Orders = lazy(() => import("./pages/Orders"));

const OrderDetails = lazy(
  () => import("./pages/OrderDetails")
);

const Policy = lazy(() => import("./pages/Policy"));

const NotFound = lazy(
  () => import("./pages/NotFound")
);

const Profile = lazy(() => import("./pages/Profile"));

// ========================================
// GLOBAL CSS
// ========================================

import "./App.css";
import "./pages/OrderTracking.css";

// ========================================
// PAGE LOADING COMPONENT
// ========================================

function PageLoader() {
  return (
    <section
      className="app-page-loader"
      role="status"
      aria-live="polite"
    >
      <div
        className="app-loading-spinner"
        aria-hidden="true"
      />

      <h2>Loading...</h2>

      <p>Please wait a moment.</p>
    </section>
  );
}

// ========================================
// MAIN APPLICATION
// ========================================

export default function App() {
  const user = useSelector(
    (s) => s.auth.user
  );

  // ========================================
  // CART MANAGEMENT
  // ========================================

  const { cart, C, add } = useCart();

  // ========================================
  // RESTORE AUTHENTICATION SESSION
  // ========================================

  useEffect(() => {
    restore().catch(() => {});
  }, []);

  // ========================================
  // APPLICATION UI
  // ========================================

  return (
    <>
      {/* GLOBAL NAVBAR */}

      <Navbar
        user={user}
        cart={cart}
      />

      {/* MAIN PAGE CONTENT */}

      <main>
        <Suspense fallback={<PageLoader />}>
          <Routes>

            {/* HOMEPAGE */}

            <Route
              path="/"
              element={<Home />}
            />

            {/* SHOP */}

            <Route
              path="/shop"
              element={<Shop />}
            />

            {/* PRODUCT DETAILS */}

            <Route
              path="/product/:slug"
              element={<Product add={add} />}
            />

            {/* SHOPPING CART */}

            <Route
              path="/cart"
              element={
                <Cart
                  cart={cart}
                  C={C}
                />
              }
            />

            {/* CUSTOMER PROFILE */}

            <Route
              path="/profile"
              element={<Profile />}
            />

            {/* CUSTOMER ORDERS */}

            <Route
              path="/orders"
              element={<Orders />}
            />

            {/* ADVANCED ORDER TRACKING */}

            <Route
              path="/orders/:id"
              element={<OrderDetails />}
            />

            {/* AUTHENTICATION */}

            <Route
              path="/auth"
              element={
                user ? (
                  <p>
                    Signed in as {user.name}
                  </p>
                ) : (
                  <Auth />
                )
              }
            />

            {/* POLICY PAGES */}

            <Route
              path="/policy/:slug"
              element={<Policy />}
            />

            {/* PAGE NOT FOUND */}

            <Route
              path="*"
              element={<NotFound />}
            />

          </Routes>
        </Suspense>
      </main>

      {/* GLOBAL FOOTER */}

      <Footer />
    </>
  );
}