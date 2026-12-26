
import React, {
  useState,
  useRef,
} from "react";

import { Link } from "react-router-dom";

import { useSelector } from "react-redux";

import {
  ShoppingBag,
  Minus,
  Plus,
  Trash2,
  MapPin,
  Truck,
  Package,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  CheckCircle,
} from "lucide-react";

import { api, errorText } from "../api";

import loadRazorpay from "../utils/razorpay";

import AddressMap from "../components/AddressMap";

import PaymentResult from "../components/PaymentResult";

import "./Cart.css";

// ========================================
// CONSTANTS
// ========================================

const MIN_QUANTITY = 1;
const MAX_QUANTITY = 20;

const CONFIRMED_STATUSES = [
  "paid",
  "packing",
  "out_for_delivery",
  "delivered",
];

// ========================================
// VALIDATE LOCATION
// ========================================

function validLocation(location) {

  return (
    location !== null &&
    typeof location === "object" &&
    Number.isFinite(location.lat) &&
    Number.isFinite(location.lng) &&
    location.lat >= -90 &&
    location.lat <= 90 &&
    location.lng >= -180 &&
    location.lng <= 180
  );

}

// ========================================
// FORMAT CURRENCY
// ========================================

function formatAmount(amount) {

  if (!Number.isFinite(amount)) {
    return "Unavailable";
  }

  return `₹${amount.toFixed(2)}`;

}

// ========================================
// CART PRODUCT IMAGE
// ========================================

function CartProductImage({
  image,
  name,
}) {

  const [failed, setFailed] = useState(false);

  if (!image || failed) {

    return (

      <div className="cart-product-placeholder">

        <Package
          size={36}
          strokeWidth={1.4}
          aria-hidden="true"
        />

      </div>

    );

  }

  return (

    <img
      src={image}
      alt={name}
      loading="lazy"
      onError={() => setFailed(true)}
    />

  );

}

// ========================================
// CART COMPONENT
// ========================================

export default function Cart({
  cart,
  C,
}) {

  const user = useSelector(
    (s) => s.auth.user
  );

  const [address, A] = useState({
    text: "",
    pincode: "",
    location: null,
  });

  const [message, M] = useState("");

  const [quote, Q] = useState(null);

  const [loading, setLoading] =
    useState(false);

  const [
    pendingVerification,
    setPendingVerification,
  ] = useState(null);

  const [
    paymentResult,
    setPaymentResult,
  ] = useState(null);

  const busy = useRef(false);

  // ======================================
  // RESET QUOTE
  // ======================================

  function resetQuote() {

    Q(null);

    M("");

  }

  // ======================================
  // UPDATE ADDRESS
  // ======================================

  function updateAddress(key, value) {

    if (
      busy.current ||
      pendingVerification
    ) {
      return;
    }

    A((prev) => ({
      ...prev,
      [key]: value,
    }));

    resetQuote();

  }

  // ======================================
  // UPDATE QUANTITY
  // ======================================

  function updateQuantity(index, value) {

    if (
      busy.current ||
      pendingVerification
    ) {
      return;
    }

    const quantity = Number(value);

    if (
      !Number.isInteger(quantity) ||
      quantity < MIN_QUANTITY ||
      quantity > MAX_QUANTITY
    ) {
      return;
    }

    C(
      cart.map((item, i) =>
        i === index
          ? {
              ...item,
              qty: quantity,
            }
          : item
      )
    );

    resetQuote();

  }

  // ======================================
  // REMOVE ITEM
  // ======================================

  function removeItem(index) {

    if (
      busy.current ||
      pendingVerification
    ) {
      return;
    }

    C(
      cart.filter(
        (_, i) => i !== index
      )
    );

    resetQuote();

  }

  // ======================================
  // CONFIRM PAYMENT
  // ======================================

  function confirmPayment(orderId, order) {

    if (
      !order ||
      order._id !== orderId ||
      !order.paymentId ||
      !order.paidAt ||
      order.paymentReview?.paymentId ||
      !CONFIRMED_STATUSES.includes(
        order.status
      )
    ) {

      throw new Error(
        "Payment confirmation is still pending."
      );

    }

    // Clear cart only after backend confirmation

    C([]);

    Q(null);

    M("");

    setPendingVerification(null);

    setPaymentResult({
      status: "success",
      order,
    });

  }

  // ======================================
  // VERIFY EXISTING TEST PAYMENT
  // ======================================

  async function verifyPayment(
    orderId,
    response
  ) {

    const verified = await api.post(
      `/orders/${orderId}/verify`,
      response
    );

    confirmPayment(
      orderId,
      verified
    );

  }

  // ======================================
  // CHECK EXISTING ORDER STATUS
  // ======================================

  async function retryVerification() {

    if (
      busy.current ||
      !pendingVerification ||
      !user
    ) {
      return;
    }

    busy.current = true;

    setLoading(true);

    M("");

    setPaymentResult((previous) => ({
      ...previous,
      status: "verifying",
    }));

    try {

      const {
        orderId,
        response,
      } = pendingVerification;

      if (response) {

        try {

          await verifyPayment(
            orderId,
            response
          );

          return;

        } catch {

          // Check stored order status below.

        }

      }

      const order = await api.get(
        `/orders/${orderId}`
      );

      setPaymentResult({
        status: "pending",
        order,
      });

      confirmPayment(
        orderId,
        order
      );

    } catch {

      setPaymentResult((previous) => ({
        ...previous,
        status: "pending",
      }));

      M(
        "Payment confirmation is pending. " +
          "Do not start another payment."
      );

    } finally {

      setLoading(false);

      busy.current = false;

    }

  }

  // ======================================
  // EXISTING TEST MODE CHECKOUT
  // ======================================

  async function checkout(pay = false) {

    if (
      busy.current ||
      pendingVerification
    ) {
      return;
    }

    M("");

    // USER VALIDATION

    if (!user) {

      M("Please login to continue.");

      return;

    }

    // CART VALIDATION

    if (!cart.length) {

      M("Your cart is empty.");

      return;

    }

    const invalidQuantity = cart.some(
      (item) =>
        !Number.isInteger(item.qty) ||
        item.qty < MIN_QUANTITY ||
        item.qty > MAX_QUANTITY
    );

    if (invalidQuantity) {

      M("Please enter a valid quantity.");

      return;

    }

    // ADDRESS VALIDATION

    if (!address.text.trim()) {

      M("Please enter your delivery address.");

      return;

    }

    if (address.text.trim().length > 500) {

      M("Delivery address is too long.");

      return;

    }

    // PIN CODE VALIDATION

    if (
      !/^[1-9]\d{5}$/.test(address.pincode)
    ) {

      M(
        "Please enter a valid 6-digit PIN code."
      );

      return;

    }

    // MAP VALIDATION

    if (!validLocation(address.location)) {

      M(
        "Please select your delivery location on the map."
      );

      return;

    }

    // QUOTE VALIDATION

    if (pay && !quote) {

      M("Please check delivery first.");

      return;

    }

    busy.current = true;

    setLoading(true);

    let checkoutOrder = null;

    try {

      // ==================================
      // GEOJSON PAYLOAD
      // ==================================

      const payload = {

        items: cart.map((item) => ({
          product: item.product,
          sku: item.sku,
          qty: item.qty,
        })),

        address: {

          text: address.text.trim(),

          pincode: address.pincode,

          location: {

            type: "Point",

            coordinates: [
              address.location.lng,
              address.location.lat,
            ],

          },

        },

      };

      // ==================================
      // QUOTE OR CREATE TEST ORDER
      // ==================================

      const result = await api.post(
        pay ? "/orders" : "/quote",
        payload
      );

      // ==================================
      // DELIVERY QUOTE
      // ==================================

      if (!pay) {

        if (
          !result?.branch ||
          !Number.isFinite(result.total)
        ) {

          throw new Error(
            "Invalid delivery response."
          );

        }

        Q(result);

        M(
          `Delivery available from ${
            result.branchName ||
            "nearest branch"
          }.`
        );

        return;

      }

      // ==================================
      // VALIDATE TEST PAYMENT RESPONSE
      // ==================================

      if (
        typeof result?.key !== "string" ||
        !result?.payment?.id ||
        !result?.order?._id ||
        !Number.isSafeInteger(
          result.payment.amount
        ) ||
        result.payment.amount <= 0
      ) {

        throw new Error(
          "Invalid payment response from server."
        );

      }

      // TEST MODE ONLY

      if (
        !result.key.startsWith("rzp_test_")
      ) {

        throw new Error(
          "Only Test Mode payments are allowed."
        );

      }

      // CHECK SERVER TOTAL

      if (
        result.payment.amount !==
        Math.round(quote.total * 100)
      ) {

        Q(null);

        M(
          "Order total changed. " +
            "Please check delivery and total again."
        );

        return;

      }

      // ==================================
      // LOAD EXISTING CHECKOUT SDK
      // ==================================

      await loadRazorpay();

      if (!window.Razorpay) {

        throw new Error(
          "Unable to load payment service."
        );

      }

      checkoutOrder = result.order;

      // ==================================
      // EXISTING TEST CHECKOUT
      // ==================================

      await new Promise((resolve, reject) => {

        let verifying = false;

        let finished = false;

        let attemptFailed = false;

        const razorpay = new window.Razorpay({

          key: result.key,

          order_id: result.payment.id,

          amount: result.payment.amount,

          currency: "INR",

          name: "Bartwal Sweet Shop",

          description: "Sweet Shop Test Order",

          theme: {
            color: "#681e2b",
          },

          // PAYMENT CALLBACK

          handler: async (response) => {

            if (
              finished ||
              verifying
            ) {
              return;
            }

            verifying = true;

            M("");

            setPaymentResult({
              status: "verifying",
              order: result.order,
            });

            setPendingVerification({
              orderId: result.order._id,
              response,
            });

            try {

              await verifyPayment(
                result.order._id,
                response
              );

            } catch {

              Q(null);

              setPaymentResult({
                status: "pending",
                order: result.order,
              });

            } finally {

              finished = true;

              resolve();

            }

          },

          // CHECKOUT CLOSED

          modal: {

            confirm_close: true,

            ondismiss: () => {

              if (
                verifying ||
                finished
              ) {
                return;
              }

              finished = true;

              Q(null);

              M("");

              setPendingVerification({
                orderId: result.order._id,
                response: null,
              });

              setPaymentResult({

                status: attemptFailed
                  ? "failed"
                  : "cancelled",

                order: result.order,

              });

              resolve();

            },

          },

        });

        // TEST PAYMENT ATTEMPT FAILED

        razorpay.on(
          "payment.failed",

          () => {

            if (
              !verifying &&
              !finished
            ) {

              attemptFailed = true;

              M(
                "Test payment attempt failed. " +
                "Close the payment window to check your order."
              );

            }

          }
        );

        try {

          razorpay.open();

        } catch (error) {

          finished = true;

          reject(error);

        }

      });

    } catch (error) {

      Q(null);

      if (checkoutOrder) {

        setPendingVerification({
          orderId: checkoutOrder._id,
          response: null,
        });

        setPaymentResult({
          status: "pending",
          order: checkoutOrder,
        });

      } else {

        M(
          errorText(error) ||
          "Something went wrong."
        );

      }

    } finally {

      setLoading(false);

      busy.current = false;

    }

  }

  // ======================================
  // CART SUMMARY
  // ======================================

  const cartDisabled =
    loading ||
    Boolean(pendingVerification);

  const totalQuantity = cart.reduce(
    (total, item) =>
      total +
      (
        Number.isInteger(item.qty) &&
        item.qty > 0
          ? item.qty
          : 0
      ),
    0
  );

  const quoteItems =
    Array.isArray(quote?.items)
      ? quote.items
      : [];

  // ======================================
  // PAYMENT RESULT SCREEN
  // ======================================

  if (paymentResult && user) {

    return (

      <section className="cart-page">

        <PaymentResult
          status={paymentResult.status}
          order={paymentResult.order}
          loading={loading}
          onCheckStatus={
            pendingVerification
              ? retryVerification
              : undefined
          }
        />

        {message && (

          <p
            className="cart-message"
            role="status"
          >

            {message}

          </p>

        )}

      </section>

    );

  }

  // ======================================
  // EMPTY CART
  // ======================================

  if (!cart.length) {

    return (

      <section className="cart-page">

        <div className="cart-empty">

          <div className="cart-empty-icon">

            <ShoppingBag
              size={58}
              strokeWidth={1.3}
              aria-hidden="true"
            />

          </div>

          <h1>Your cart is empty</h1>

          <p>

            Discover your favourite Indian sweets.

          </p>

          <Link
            className="cart-primary-button"
            to="/shop"
          >

            Explore Sweets

            <ArrowRight
              size={18}
              aria-hidden="true"
            />

          </Link>

          <Link
            className="cart-text-link"
            to="/orders"
          >

            View My Orders

          </Link>

        </div>

      </section>

    );

  }

  // ======================================
  // PREMIUM CART UI
  // ======================================

  return (

    <section className="cart-page">

      {/* BACK TO SHOP */}

      <Link
        to="/shop"
        className="cart-back-link"
      >

        <ArrowLeft
          size={17}
          aria-hidden="true"
        />

        Continue Shopping

      </Link>

      {/* PAGE HEADER */}

      <div className="cart-page-header">

        <h1>Shopping Cart</h1>

        <p>

          {totalQuantity}{" "}

          {totalQuantity === 1
            ? "item"
            : "items"} in your cart

        </p>

      </div>

      {/* ==================================
          CHECKOUT PROGRESS
      ================================== */}

      <div
        className="cart-progress"
        aria-label="Checkout progress"
      >

        <span className="cart-progress-active">

          <ShoppingBag size={17} />

          Cart

        </span>

        <span
          className="cart-progress-line"
          aria-hidden="true"
        />

        <span
          className={
            quote
              ? "cart-progress-active"
              : ""
          }
        >

          <Truck size={17} />

          Delivery

        </span>

        <span
          className="cart-progress-line"
          aria-hidden="true"
        />

        <span>

          <ShieldCheck size={17} />

          Test Checkout

        </span>

      </div>

      {/* ==================================
          CART MAIN LAYOUT
      ================================== */}

      <div className="cart-layout">

        {/* =================================
            LEFT COLUMN
        ================================= */}

        <div className="cart-main">

          {/* ===============================
              CART PRODUCTS
          =============================== */}

          <div className="cart-card">

            <h2>Your Items</h2>

            <div className="cart-items-list">

              {cart.map((item, index) => {

                const details = quoteItems.find(
                  (line) =>
                    String(line.product) ===
                      String(item.product) &&
                    line.sku === item.sku
                );

                const name =
                  details?.name ||
                  item.sku;

                const weight =
                  details?.weight;

                const image =
                  typeof details?.image === "string"
                    ? details.image
                    : "";

                const price =
                  Number.isFinite(details?.price)
                    ? details.price * item.qty
                    : null;

                return (

                  <article
                    className="cart-item"
                    key={
                      `${item.product}-${item.sku}`
                    }
                  >

                    {/* PRODUCT IMAGE */}

                    <div className="cart-product-image">

                      <CartProductImage
                        key={image}
                        image={image}
                        name={name}
                      />

                    </div>

                    {/* PRODUCT INFORMATION */}

                    <div className="cart-item-details">

                      <strong>{name}</strong>

                      <span className="cart-item-sku">

                        SKU: {item.sku}

                      </span>

                      {weight && (

                        <span className="cart-item-weight">

                          {weight}

                        </span>

                      )}

                      {price !== null && (

                        <strong className="cart-item-price">

                          {formatAmount(price)}

                        </strong>

                      )}

                    </div>

                    {/* QUANTITY CONTROLS */}

                    <div className="cart-item-controls">

                      <label
                        htmlFor={`quantity-${index}`}
                      >

                        Quantity

                      </label>

                      <div className="cart-quantity">

                        <button
                          type="button"
                          aria-label={`Decrease ${item.sku} quantity`}
                          disabled={
                            cartDisabled ||
                            item.qty <= MIN_QUANTITY
                          }
                          onClick={() =>
                            updateQuantity(
                              index,
                              Number(item.qty) - 1
                            )
                          }
                        >

                          <Minus
                            size={16}
                            aria-hidden="true"
                          />

                        </button>

                        <input
                          id={`quantity-${index}`}
                          type="number"
                          min={MIN_QUANTITY}
                          max={MAX_QUANTITY}
                          step="1"
                          value={item.qty}
                          disabled={cartDisabled}
                          onChange={(event) =>
                            updateQuantity(
                              index,
                              event.target.value
                            )
                          }
                        />

                        <button
                          type="button"
                          aria-label={`Increase ${item.sku} quantity`}
                          disabled={
                            cartDisabled ||
                            item.qty >= MAX_QUANTITY
                          }
                          onClick={() =>
                            updateQuantity(
                              index,
                              Number(item.qty) + 1
                            )
                          }
                        >

                          <Plus
                            size={16}
                            aria-hidden="true"
                          />

                        </button>

                      </div>

                      <button
                        type="button"
                        className="cart-remove-button"
                        disabled={cartDisabled}
                        onClick={() =>
                          removeItem(index)
                        }
                      >

                        <Trash2
                          size={15}
                          aria-hidden="true"
                        />

                        Remove

                      </button>

                    </div>

                  </article>

                );

              })}

            </div>

          </div>

          {/* ===============================
              LOGIN REQUIRED
          =============================== */}

          {!user ? (

            <div className="cart-card cart-login-card">

              <h2>Sign in to checkout</h2>

              <p>

                Sign in to check delivery
                availability for your order.

              </p>

              <Link
                className="cart-primary-button"
                to="/auth"
              >

                Sign in

                <ArrowRight
                  size={18}
                  aria-hidden="true"
                />

              </Link>

            </div>

          ) : (

            /* =============================
               DELIVERY DETAILS
            ============================= */

            <div className="cart-card">

              <div className="cart-card-heading">

                <MapPin
                  size={22}
                  aria-hidden="true"
                />

                <h2>Delivery Details</h2>

              </div>

              {/* ADDRESS FORM */}

              <div className="cart-address-form">

                <label htmlFor="deliveryAddress">

                  Delivery Address

                </label>

                <input
                  id="deliveryAddress"
                  type="text"
                  placeholder="House no, street, area"
                  value={address.text}
                  maxLength={500}
                  autoComplete="street-address"
                  disabled={cartDisabled}
                  onChange={(event) =>
                    updateAddress(
                      "text",
                      event.target.value
                    )
                  }
                />

                <label htmlFor="pincode">

                  PIN Code

                </label>

                <input
                  id="pincode"
                  type="text"
                  placeholder="Enter 6-digit PIN code"
                  value={address.pincode}
                  maxLength={6}
                  inputMode="numeric"
                  autoComplete="postal-code"
                  disabled={cartDisabled}
                  onChange={(event) =>
                    updateAddress(
                      "pincode",

                      event.target.value
                        .replace(/\D/g, "")
                        .slice(0, 6)
                    )
                  }
                />

              </div>

              {/* EXISTING LEAFLET MAP */}

              <div className="cart-map-container">

                <h3>Select delivery location</h3>

                <AddressMap
                  value={address.location}
                  disabled={cartDisabled}
                  onChange={(location) =>
                    updateAddress(
                      "location",
                      location
                    )
                  }
                />

              </div>

              {validLocation(
                address.location
              ) ? (

                <div className="cart-location-success">

                  <CheckCircle
                    size={18}
                    aria-hidden="true"
                  />

                  <span>

                    Delivery location selected.

                  </span>

                </div>

              ) : (

                <p className="cart-map-note">

                  Select your delivery location
                  on the map or use the existing
                  location button.

                </p>

              )}

              {/* DELIVERY CHECK */}

              <button
                type="button"
                className="cart-primary-button"
                disabled={cartDisabled}
                onClick={() => checkout(false)}
              >

                {loading
                  ? "Please wait..."
                  : "Check delivery & total"}

                <Truck
                  size={18}
                  aria-hidden="true"
                />

              </button>

            </div>

          )}

          {/* STATUS MESSAGE */}

          {message && (

            <p
              className="cart-message"
              aria-live="polite"
              role="status"
            >

              {message}

            </p>

          )}

          {/* RECOVERY */}

          {pendingVerification && user && (

            <PaymentResult
              status="pending"
              loading={loading}
              onCheckStatus={retryVerification}
            />

          )}

        </div>

        {/* =================================
            RIGHT COLUMN — ORDER SUMMARY
        ================================= */}

        <aside className="cart-sidebar">

          <div className="cart-summary">

            <h2>Order Summary</h2>

            {/* PACKAGE COUNT */}

            <div className="cart-summary-row">

              <span>Total Packages</span>

              <strong>

                {totalQuantity}

              </strong>

            </div>

            {/* DELIVERY QUOTE DETAILS */}

            {quote ? (

              <>

                <div className="cart-quote-success">

                  <CheckCircle size={18} />

                  Delivery available

                </div>

                {/* DELIVERY BRANCH */}

                <div className="cart-summary-row">

                  <span>Delivery Branch</span>

                  <strong>

                    {quote.branchName ||
                      "Assigned branch"}

                  </strong>

                </div>

                {/* DELIVERY DISTANCE */}

                {Number.isFinite(
                  quote.distanceKm
                ) && (

                  <div className="cart-summary-row">

                    <span>Delivery Distance</span>

                    <strong>

                      {quote.distanceKm.toFixed(2)}
                      {" km"}

                    </strong>

                  </div>

                )}

                {/* DELIVERY TIME */}

                {Number.isFinite(
                  quote.estimatedMinutes
                ) && (

                  <div className="cart-summary-row">

                    <span>Estimated Delivery</span>

                    <strong>

                      {quote.estimatedMinutes}
                      {" minutes"}

                    </strong>

                  </div>

                )}

                {/* PIN CODE */}

                <div className="cart-summary-row">

                  <span>Delivery PIN Code</span>

                  <strong>

                    {address.pincode}

                  </strong>

                </div>

                {/* ADDRESS */}

                <div className="cart-summary-row">

                  <span>Delivery Address</span>

                  <strong>

                    {address.text}

                  </strong>

                </div>

                {/* MAP LOCATION */}

                {validLocation(
                  address.location
                ) && (

                  <div className="cart-summary-location">

                    <strong>

                      Selected Map Location

                    </strong>

                    <p>

                      Latitude:{" "}
                      {address.location.lat.toFixed(6)}

                    </p>

                    <p>

                      Longitude:{" "}
                      {address.location.lng.toFixed(6)}

                    </p>

                  </div>

                )}

                {/* SERVER TOTAL */}

                <div className="cart-summary-total">

                  <span>Server Total</span>

                  <strong>

                    {formatAmount(quote.total)}

                  </strong>

                </div>

                {/* EXISTING TEST CHECKOUT */}

                <button
                  type="button"
                  className="cart-pay-btn"
                  disabled={cartDisabled}
                  onClick={() => checkout(true)}
                >

                  {loading
                    ? "Processing..."
                    : `Pay ${formatAmount(quote.total)} (Test Mode)`}

                </button>

              </>

            ) : (

              <>

                <div className="cart-summary-row">

                  <span>Delivery</span>

                  <strong>Not checked</strong>

                </div>

                <p className="cart-summary-note">

                  Check delivery availability
                  to receive the final server
                  calculated total.

                </p>

              </>

            )}

            {/* TEST MODE LABEL */}

            <div className="cart-test-mode">

              <ShieldCheck
                size={19}
                aria-hidden="true"
              />

              <span>

                Test mode only

              </span>

            </div>

          </div>

        </aside>

      </div>

    </section>

  );

}
