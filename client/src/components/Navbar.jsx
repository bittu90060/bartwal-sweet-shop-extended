
import React, {
  useState,
  useEffect,
  useRef,
  useId,
} from "react";

import {
  Link,
  NavLink,
  useLocation,
} from "react-router-dom";

import {
  House,
  Store,
  Package,
  UserRound,
  ShoppingBag,
  Menu,
  X,
  LogIn,
  LogOut,
  MapPin,
  ChevronRight,
  Grid2X2,
  BookOpen,
  MessageCircle,
} from "lucide-react";

import {
  api,
  setAuth,
  errorText,
} from "../api";

import "./Navbar.css";

// ========================================
// ACTIVE NAVIGATION CLASS
// ========================================

function navClass({ isActive }) {

  return isActive
    ? "bws-nav-link bws-nav-active"
    : "bws-nav-link";

}

// ========================================
// NAVBAR COMPONENT
// ========================================

export default function Navbar({
  user,
  cart,
}) {

  const location = useLocation();

  const drawerRef = useRef(null);

  const drawerId = useId();

  const drawerTitleId = useId();

  const [menuOpen, setMenuOpen] =
    useState(false);

  const [loggingOut, setLoggingOut] =
    useState(false);

  const [logoutError, setLogoutError] =
    useState("");

  // ======================================
  // DYNAMIC CART QUANTITY
  // ======================================

  const cartCount = (
    Array.isArray(cart) ? cart : []
  ).reduce((total, item) => {

    const quantity = Number(item?.qty);

    return total +
      (
        Number.isSafeInteger(quantity) &&
        quantity > 0
          ? quantity
          : 0
      );

  }, 0);

  const badgeCount =
    cartCount > 99
      ? "99+"
      : cartCount;

  // ======================================
  // OPEN MOBILE MENU
  // ======================================

  function openMenu() {

    const drawer = drawerRef.current;

    if (drawer && !drawer.open) {

      drawer.showModal();

      setMenuOpen(true);

    }

  }

  // ======================================
  // CLOSE MOBILE MENU
  // ======================================

  function closeMenu() {

    const drawer = drawerRef.current;

    if (drawer?.open) {

      drawer.close();

    }

    setMenuOpen(false);

  }

  // ======================================
  // CLOSE DRAWER ON ROUTE CHANGE
  // ======================================

  useEffect(() => {

    const drawer = drawerRef.current;

    if (drawer?.open) {

      drawer.close();

    }

    setMenuOpen(false);

  }, [
    location.pathname,
    location.search,
    location.hash,
  ]);

  // ======================================
  // CLOSE DRAWER ON DESKTOP RESIZE
  // ======================================

  useEffect(() => {

    const desktop = window.matchMedia(
      "(min-width: 1081px)"
    );

    function handleResize(event) {

      if (event.matches) {

        const drawer = drawerRef.current;

        if (drawer?.open) {

          drawer.close();

        }

        setMenuOpen(false);

      }

    }

    desktop.addEventListener(
      "change",
      handleResize
    );

    return () => {

      desktop.removeEventListener(
        "change",
        handleResize
      );

    };

  }, []);

  // ======================================
  // CUSTOMER LOGOUT
  // ======================================

  async function handleLogout() {

    if (loggingOut) {
      return;
    }

    setLoggingOut(true);

    setLogoutError("");

    try {

      await api.post("/auth/logout");

      // Preserve existing authentication logic

      setAuth(null);

      closeMenu();

    } catch (error) {

      setLogoutError(
        errorText(error) ||
          "Unable to logout. Please try again."
      );

    } finally {

      setLoggingOut(false);

    }

  }

  // ======================================
  // MOBILE NAVIGATION ITEMS
  // ======================================

  const drawerLinks = [

    {
      label: "Home",
      to: "/",
      icon: House,
      end: true,
    },

    {
      label: "Shop Sweets",
      to: "/shop",
      icon: Store,
    },

    {
      label: "Categories",
      to: "/#home-categories",
      icon: Grid2X2,
    },
    {
      label: "Our Story",
      to: "/#home-story",
      icon: BookOpen,
    },
    {
      label: "My Orders",
      to: "/orders",
      icon: Package,
    },
    {
      label: "Contact",
      to: "/#contact",
      icon: MessageCircle,
    },

    ...(user
      ? [
          {
            label: "My Profile",
            to: "/profile",
            icon: UserRound,
          },
        ]
      : []),

    {
      label: `Cart (${cartCount})`,
      to: "/cart",
      icon: ShoppingBag,
    },

  ];

  // ======================================
  // MOBILE BOTTOM NAVIGATION
  // ======================================

  const bottomLinks = [

    {
      label: "Home",
      to: "/",
      icon: House,
      end: true,
    },

    {
      label: "Shop",
      to: "/shop",
      icon: Store,
    },

    {
      label: "Orders",
      to: "/orders",
      icon: Package,
    },

    {
      label: user
        ? "Profile"
        : "Login",

      to: user
        ? "/profile"
        : "/auth",

      icon: user
        ? UserRound
        : LogIn,
    },

  ];

  // ======================================
  // NAVBAR UI
  // ======================================

  return (

    <>

      {/* ==================================
          STICKY PREMIUM HEADER
      ================================== */}

      <header className="bws-navbar">

        {/* LOCATION TOP BAR */}

        <div className="bws-navbar-topbar">
          <div className="bws-topbar-inner">
            <div className="bws-topbar-links">
              <Link to="/#contact"><MessageCircle size={14} aria-hidden="true" /> Contact</Link>
              <span className="bws-topbar-divider" aria-hidden="true" />
              <Link to="/orders"><Package size={14} aria-hidden="true" /> Order status</Link>
            </div>
            <div className="bws-topbar-location">
              <MapPin size={14} aria-hidden="true" />
              <span>Dehradun <span aria-hidden="true">·</span> Haridwar</span>
            </div>
          </div>
        </div>

        {/* MAIN NAVIGATION */}

        <div className="bws-navbar-container">

          {/* MOBILE MENU BUTTON */}

          <button
            type="button"
            className="bws-nav-icon-button bws-mobile-menu-button"
            aria-label="Open navigation menu"
            aria-expanded={menuOpen}
            aria-controls={drawerId}
            onClick={openMenu}
          >

            <Menu
              size={27}
              strokeWidth={1.8}
              aria-hidden="true"
            />

          </button>

          {/* BRAND LOGO */}

          <Link
            to="/"
            className="bws-navbar-logo"
            aria-label="Bartwal Sweet Shop Home"
          >

            <span className="bws-logo-symbol">
              ✦
            </span>

            <span className="bws-logo-text">

              <strong>BARTWAL</strong>

              <small>SWEET SHOP</small>

            </span>

          </Link>

          {/* ================================
              DESKTOP NAVIGATION
          ================================ */}

          <nav className="bws-desktop-nav" aria-label="Main navigation">
            <NavLink to="/" end className={({ isActive }) => navClass({ isActive: isActive && !location.hash })}>Home</NavLink>
            <NavLink to="/shop" className={navClass}>Shop</NavLink>
            <Link to="/#home-categories" className={`bws-nav-link ${location.hash === "#home-categories" ? "bws-nav-active" : ""}`}>Categories</Link>
            <Link to="/#home-story" className={`bws-nav-link ${location.hash === "#home-story" ? "bws-nav-active" : ""}`}>Our Story</Link>
            <NavLink to="/orders" className={navClass}>Orders</NavLink>
            <Link to="/#contact" className={`bws-nav-link ${location.hash === "#contact" ? "bws-nav-active" : ""}`}>Contact</Link>
            {user && <NavLink to="/profile" className={navClass}>Profile</NavLink>}
          </nav>

          {/* ================================
              CART AND ACCOUNT ACTIONS
          ================================ */}

          <div className="bws-navbar-actions">

            {/* SHOPPING CART */}

            <NavLink
              to="/cart"
              className="bws-navbar-cart"
              aria-label={`Cart (${cartCount})`}
            >

              <span className="bws-cart-icon-wrap">

                <ShoppingBag
                  size={25}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />

                <span
                  className="bws-cart-badge"
                  aria-hidden="true"
                >

                  {badgeCount}

                </span>

              </span>

              <span
                className="bws-cart-text"
                aria-hidden="true"
              >

                Cart ({cartCount})

              </span>

            </NavLink>

            {/* DESKTOP ACCOUNT ACTION */}

            <div className="bws-desktop-account">

              {user ? (

                <button
                  type="button"
                  className="bws-account-button"
                  disabled={loggingOut}
                  onClick={handleLogout}
                >

                  <LogOut
                    size={17}
                    aria-hidden="true"
                  />

                  {loggingOut
                    ? "Logging out..."
                    : "Logout"}

                </button>

              ) : (

                <Link
                  to="/auth"
                  className="bws-account-button"
                >

                  <UserRound
                    size={18}
                    aria-hidden="true"
                  />

                  Login

                </Link>

              )}

            </div>

          </div>

        </div>

        {/* LOGOUT ERROR MESSAGE */}

        {logoutError && !menuOpen && (

          <div
            className="bws-navbar-error"
            role="alert"
          >

            {logoutError}

          </div>

        )}

      </header>

      {/* ==================================
          MOBILE NAVIGATION DRAWER
      ================================== */}

      <dialog
        id={drawerId}
        ref={drawerRef}
        className="bws-nav-drawer"
        aria-labelledby={drawerTitleId}
        onClose={() => setMenuOpen(false)}
        onClick={(event) => {

          // Close only when the backdrop
          // is clicked.

          if (
            event.target ===
            event.currentTarget
          ) {

            closeMenu();

          }

        }}
      >

        <div className="bws-drawer-panel">

          {/* DRAWER HEADER */}

          <div className="bws-drawer-header">

            <div>

              <h2 id={drawerTitleId}>
                Bartwal Sweet Shop
              </h2>

              <p>
                DEHRADUN • HARIDWAR
              </p>

            </div>

            <button
              type="button"
              className="bws-drawer-close"
              aria-label="Close navigation menu"
              onClick={closeMenu}
            >

              <X
                size={24}
                aria-hidden="true"
              />

            </button>

          </div>

          {/* ================================
              CUSTOMER INFORMATION
          ================================ */}

          {user && (

            <div className="bws-drawer-user">

              <div className="bws-drawer-user-icon">

                <UserRound
                  size={23}
                  aria-hidden="true"
                />

              </div>

              <div className="bws-drawer-user-info">

                <strong>

                  {user.name || "Customer"}

                </strong>

                {user.email && (

                  <span>

                    {user.email}

                  </span>

                )}

              </div>

            </div>

          )}

          {/* ================================
              DRAWER LINKS
          ================================ */}

          <nav
            className="bws-drawer-links"
            aria-label="Mobile navigation"
          >

            {drawerLinks.map((item) => {

              const Icon = item.icon;

              return (

                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={closeMenu}
                  className={({ isActive }) =>
                    `bws-drawer-link ${
                      (item.to.includes("#")
                        ? location.pathname === "/" && location.hash === item.to.slice(1)
                        : isActive && (item.to !== "/" || !location.hash))
                        ? "bws-drawer-active"
                        : ""
                    }`
                  }
                >

                  <Icon
                    size={21}
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />

                  <span>{item.label}</span>

                  <ChevronRight
                    size={17}
                    aria-hidden="true"
                  />

                </NavLink>

              );

            })}

          </nav>

          {/* ================================
              DRAWER LOGIN / LOGOUT
          ================================ */}

          <div className="bws-drawer-footer">

            {logoutError && (

              <p
                className="bws-drawer-error"
                role="alert"
              >

                {logoutError}

              </p>

            )}

            {user ? (

              <button
                type="button"
                className="bws-drawer-auth-button"
                disabled={loggingOut}
                onClick={handleLogout}
              >

                <LogOut
                  size={19}
                  aria-hidden="true"
                />

                {loggingOut
                  ? "Logging out..."
                  : "Logout"}

              </button>

            ) : (

              <Link
                to="/auth"
                className="bws-drawer-auth-button"
                onClick={closeMenu}
              >

                <LogIn
                  size={19}
                  aria-hidden="true"
                />

                Login

              </Link>

            )}

          </div>

        </div>

      </dialog>

      {/* ==================================
          MOBILE BOTTOM NAVIGATION
      ================================== */}

      <nav
        className="bws-mobile-bottom-nav"
        aria-label="Quick mobile navigation"
      >

        {bottomLinks.map((item) => {

          const Icon = item.icon;

          return (

            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `bws-bottom-link ${
                  isActive
                    ? "bws-bottom-active"
                    : ""
                }`
              }
            >

              <Icon
                size={22}
                strokeWidth={1.8}
                aria-hidden="true"
              />

              <span>{item.label}</span>

            </NavLink>

          );

        })}

      </nav>

    </>

  );

}
