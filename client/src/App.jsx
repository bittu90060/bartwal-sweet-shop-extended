import React, { useEffect } from "react";

import { Routes, Route } from "react-router-dom";

import { useSelector } from "react-redux";

import { restore } from "./api";

// ========================================
// AUTHENTICATION
// ========================================

import Auth from "./Auth";

// ========================================
// CUSTOM HOOKS
// ========================================

import useCart from "./hooks/useCart";

// ========================================
// CUSTOMER PAGES
// ========================================

import Home from "./pages/Home";
import Shop from "./pages/Shop";
import Product from "./pages/Product";
import Cart from "./pages/Cart";
import Orders from "./pages/Orders";
import OrderDetails from "./pages/OrderDetails";
import Policy from "./pages/Policy";
import NotFound from "./pages/NotFound";
import Profile from "./pages/Profile";

// ========================================
// GLOBAL COMPONENTS
// ========================================

import Navbar from "./components/Navbar";
import Footer from "./components/Footer";

// ========================================
// GLOBAL CSS
// ========================================

import "./App.css";

// ========================================
// ORDER TRACKING CSS
// ========================================

import "./pages/OrderTracking.css";

// ========================================
// MAIN APPLICATION
// ========================================

export default function App() {

  // ======================================
  // AUTHENTICATED CUSTOMER
  // ======================================

  const user = useSelector(
    (s) => s.auth.user
  );

  // ======================================
  // SHOPPING CART
  // ======================================

  const { cart, C, add } = useCart();

  // ======================================
  // RESTORE AUTHENTICATION SESSION
  // ======================================

  useEffect(() => {

    restore().catch(() => {});

  }, []);

  // ======================================
  // APPLICATION UI
  // ======================================

  return (

    <>

      {/* ==================================
          TASK 9.3 — PREMIUM NAVBAR
      ================================== */}

      <Navbar
        user={user}
        cart={cart}
      />

      {/* ==================================
          MAIN PAGE CONTENT
      ================================== */}

      <main>

        <Routes>

          {/* ==============================
              TASK 9.1 — PREMIUM HOMEPAGE
          ============================== */}

          <Route
            path="/"
            element={<Home />}
          />

          {/* ==============================
              TASK 9.2 — ADVANCED SHOP
          ============================== */}

          <Route
            path="/shop"
            element={<Shop />}
          />

          {/* PRODUCT DETAILS */}

          <Route
            path="/product/:slug"
            element={
              <Product add={add} />
            }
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

          {/* CUSTOMER ORDER HISTORY */}

          <Route
            path="/orders"
            element={<Orders />}
          />

          {/* ==============================
              TASK 8 — ORDER TRACKING
          ============================== */}

          <Route
            path="/orders/:id"
            element={<OrderDetails />}
          />

          {/* ==============================
              LOGIN AND REGISTRATION
          ============================== */}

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

          {/* ==============================
              POLICY PAGES
          ============================== */}

          <Route
            path="/policy/:slug"
            element={<Policy />}
          />

          {/* ==============================
              404 PAGE NOT FOUND
          ============================== */}

          <Route
            path="*"
            element={<NotFound />}
          />

        </Routes>

      </main>

      {/* ==================================
          GLOBAL FOOTER
      ================================== */}

      <Footer />

    </>

  );

}