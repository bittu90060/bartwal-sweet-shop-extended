
import React, { useState } from "react";

import { Link } from "react-router-dom";

import {
  ArrowRight,
  Package,
} from "lucide-react";

import "./ProductCard.css";

// ========================================
// FORMAT PRODUCT PRICE
// ========================================

function formatPrice(value) {

  if (
    !Number.isFinite(value) ||
    value < 0
  ) {
    return "Price unavailable";
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);

}

// ========================================
// PRODUCT IMAGE
// ========================================

function ProductImage({ src, name }) {

  const [failed, setFailed] = useState(false);

  if (!src || failed) {

    return (

      <div className="bws-product-image-placeholder">

        <Package
          size={42}
          strokeWidth={1.3}
          aria-hidden="true"
        />

        <span>Image unavailable</span>

      </div>

    );

  }

  return (

    <img
      src={src}
      alt={name}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />

  );

}

// ========================================
// PRODUCT CARD
// ========================================

export default function ProductCard({ p }) {

  if (!p) {
    return null;
  }

  // ======================================
  // PRODUCT INFORMATION
  // ======================================

  const productName =
    p.name || "Sweet product";

  const variants = Array.isArray(p.variants)
    ? p.variants
    : [];

  const validPrices = variants
    .map((variant) => variant?.price)
    .filter(
      (price) =>
        Number.isFinite(price) &&
        price >= 0
    );

  const minimumPrice = validPrices.length
    ? Math.min(...validPrices)
    : null;

  const maximumPrice = validPrices.length
    ? Math.max(...validPrices)
    : null;

  const hasPriceRange =
    minimumPrice !== null &&
    maximumPrice > minimumPrice;

  const weights = [...new Set(
    variants
      .map((variant) => variant?.weight)
      .filter(
        (weight) =>
          typeof weight === "string" &&
          weight.trim()
      )
  )];

  const weightLabel = weights.length
    ? weights.slice(0, 2).join(" / ")
    : "";

  const remainingWeights =
    Math.max(0, weights.length - 2);

  const productImage =
    typeof p.image === "string"
      ? p.image.trim()
      : "";

  const hasProductLink =
    typeof p.slug === "string" &&
    Boolean(p.slug.trim());

  // ======================================
  // PRODUCT CARD CONTENT
  // ======================================

  const content = (

    <>

      {/* ==================================
          PRODUCT IMAGE
      ================================== */}

      <div className="bws-product-image">

        <ProductImage
          key={productImage}
          src={productImage}
          name={productName}
        />

        {/* ================================
            VEGETARIAN INDICATOR
        ================================ */}

        {typeof p.veg === "boolean" && (

          <div
            className="bws-product-food-badge"
            title={
              p.veg
                ? "Vegetarian"
                : "Non-vegetarian"
            }
            aria-label={
              p.veg
                ? "Vegetarian"
                : "Non-vegetarian"
            }
          >

            <span
              className={
                `bws-food-mark ${
                  p.veg
                    ? "bws-veg-mark"
                    : "bws-nonveg-mark"
                }`
              }
              aria-hidden="true"
            />

          </div>

        )}

        {/* ================================
            SUGAR FREE INDICATOR
        ================================ */}

        {p.sugarFree === true && (

          <span className="bws-product-sugar-badge">
            Sugar Free
          </span>

        )}

      </div>

      {/* ==================================
          PRODUCT DETAILS
      ================================== */}

      <div className="bws-product-content">

        <h3 className="bws-product-name">

          {productName}

        </h3>

        {/* PRODUCT ORIGIN */}

        {p.origin && (

          <p className="bws-product-origin">

            {p.origin}

          </p>

        )}

        {/* AVAILABLE WEIGHT VARIANTS */}

        {weightLabel && (

          <div className="bws-product-weights">

            {weightLabel}

            {remainingWeights > 0 &&
              ` +${remainingWeights} more`}

          </div>

        )}

        {/* =================================
            SERVER PRODUCT PRICE
        ================================= */}

        <div className="bws-product-price-row">

          <div>

            {hasPriceRange && (

              <span className="bws-price-from">
                From
              </span>

            )}

            <strong className="bws-product-price">

              {formatPrice(minimumPrice)}

            </strong>

          </div>

        </div>

        {/* =================================
            VIEW PRODUCT ACTION
        ================================= */}

        <span
          className={
            `bws-product-action ${
              !hasProductLink
                ? "bws-product-action-disabled"
                : ""
            }`
          }
        >

          {hasProductLink
            ? "View Product"
            : "Product unavailable"}

          {hasProductLink && (

            <ArrowRight
              size={17}
              aria-hidden="true"
            />

          )}

        </span>

      </div>

    </>

  );

  // ======================================
  // PRODUCT NAVIGATION
  // ======================================

  if (!hasProductLink) {

    return (

      <article className="bws-product-card">

        {content}

      </article>

    );

  }

  return (

    <article className="bws-product-card">

      <Link
        to={`/product/${encodeURIComponent(p.slug)}`}
        className="bws-product-card-link"
      >

        {content}

      </Link>

    </article>

  );

}
