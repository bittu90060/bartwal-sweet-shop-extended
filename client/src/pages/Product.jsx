import React, { useState } from "react";

import { Link, useParams } from "react-router-dom";

import { Package } from "lucide-react";

import useData from "../hooks/useData";

import {
  Skeleton,
  ErrorState,
  EmptyState,
} from "../components/Feedback";

import "./Product.css";

// ========================================
// PRODUCT DETAILS SKELETON
// ========================================

function ProductDetailsSkeleton() {
  return (
    <div
      className="grid product-details-grid"
      role="status"
      aria-label="Loading product details"
    >
      <div
        className="bws-skeleton product-image-skeleton"
        aria-hidden="true"
      />

      <section
        className="stack product-details-info"
        aria-hidden="true"
      >
        <Skeleton width="85%" height="35px" />

        <Skeleton width="70%" height="18px" />

        <Skeleton width="100%" height="60px" />

        <Skeleton width="100%" height="35px" />

        <Skeleton width="100%" height="45px" />

        <Skeleton width="100%" height="48px" />
      </section>
    </div>
  );
}

// ========================================
// PRODUCT IMAGE
// ========================================

function ProductImage({ src, name }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="product-image-placeholder">
        <Package
          size={75}
          strokeWidth={1.3}
          aria-hidden="true"
        />

        <span>Image unavailable</span>
      </div>
    );
  }

  return (
    <img
      className="product-main-image"
      src={src}
      alt={name}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

// ========================================
// FORMAT PRICE
// ========================================

function formatPrice(value) {
  if (!Number.isFinite(value) || value < 0) {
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
// FORMAT PRODUCT INFORMATION
// ========================================

function formatList(value, emptyMessage) {
  if (!Array.isArray(value)) {
    return "Information unavailable";
  }

  const items = value.filter(
    (item) =>
      typeof item === "string" &&
      item.trim()
  );

  return items.length
    ? items.join(", ")
    : emptyMessage;
}

// ========================================
// PRODUCT DETAILS COMPONENT
// ========================================

function ProductContent({ product, add }) {
  const [sku, setSku] = useState("");

  const productName =
    product.name || "Sweet product";

  const productImage =
    typeof product.image === "string"
      ? product.image.trim()
      : "";

  // ========================================
  // VALID PRODUCT VARIANTS
  // ========================================

  const variants = Array.isArray(product.variants)
    ? product.variants.filter(
        (variant) =>
          variant &&
          typeof variant.sku === "string" &&
          Boolean(variant.sku.trim()) &&
          Number.isFinite(variant.price) &&
          variant.price >= 0
      )
    : [];

  const selectedVariant =
    variants.find(
      (variant) => variant.sku === sku
    ) ||
    variants[0] ||
    null;

  const canAddToCart =
    Boolean(selectedVariant) &&
    typeof product._id === "string" &&
    Boolean(product._id) &&
    typeof add === "function";

  // ========================================
  // ADD PRODUCT TO CART
  // ========================================

  function handleAddToCart() {
    if (!canAddToCart) {
      return;
    }

    add(
      product._id,
      selectedVariant.sku
    );
  }

  // ========================================
  // PRODUCT DETAILS UI
  // ========================================

  return (
    <section className="product-details-page">

      {/* BACK TO SHOP */}

      <Link
        to="/shop"
        className="bws-reset-button product-back-link"
      >
        ← Back to Shop
      </Link>

      {/* MAIN PRODUCT GRID */}

      <div className="grid product-details-grid">

        {/* LARGE PRODUCT IMAGE */}

        <div className="sweet product-details-image">
          <ProductImage
            key={productImage}
            src={productImage}
            name={productName}
          />
        </div>

        {/* PRODUCT INFORMATION */}

        <section className="stack product-details-info">

          <h1 className="product-details-title">
            {productName}
          </h1>

          {/* FOOD BADGES */}

          {(typeof product.veg === "boolean" ||
            product.sugarFree === true) && (
            <div className="product-details-badges">

              {typeof product.veg === "boolean" && (
                <span
                  className={`product-food-badge ${
                    product.veg
                      ? "product-veg"
                      : "product-nonveg"
                  }`}
                >
                  {product.veg
                    ? "Vegetarian"
                    : "Non-vegetarian"}
                </span>
              )}

              {product.sugarFree === true && (
                <span className="product-food-badge product-sugar-free">
                  Sugar free
                </span>
              )}

            </div>
          )}

          {/* PRODUCT INFORMATION */}

          <div className="product-description">

            <p>
              <strong>Origin: </strong>

              {product.origin || "Unavailable"}
            </p>

            <p>
              <strong>Shelf life: </strong>

              {product.shelfLife || "Unavailable"}
            </p>

            <p>
              <strong>Ingredients: </strong>

              {formatList(
                product.ingredients,
                "No ingredients listed."
              )}
            </p>

            <p>
              <strong>Allergens: </strong>

              {formatList(
                product.allergens,
                "No allergens listed."
              )}
            </p>

          </div>

          {/* VARIANT SELECTION */}

          {variants.length > 0 ? (
            <>
              <label
                htmlFor="product-variant"
                className="product-variant-label"
              >
                Select package size
              </label>

              <select
                id="product-variant"
                className="product-variant-select"
                value={selectedVariant?.sku || ""}
                onChange={(event) =>
                  setSku(event.target.value)
                }
              >
                {variants.map((variant) => (
                  <option
                    key={variant.sku}
                    value={variant.sku}
                  >
                    {variant.weight || variant.sku}

                    {" — "}

                    {formatPrice(variant.price)}
                  </option>
                ))}
              </select>

              {/* SELECTED PRICE */}

              <div
                className="product-price-box"
                aria-live="polite"
              >
                <span>Selected price</span>

                <h2 className="product-selected-price">
                  {formatPrice(
                    selectedVariant?.price
                  )}
                </h2>
              </div>
            </>
          ) : (
            <p role="status">
              No purchasable variants are currently
              available.
            </p>
          )}

          {/* ADD TO CART */}

          <button
            type="button"
            className="product-add-cart-btn"
            disabled={!canAddToCart}
            onClick={handleAddToCart}
          >
            {canAddToCart
              ? "Add to cart"
              : "Product unavailable"}
          </button>

          {/* VIEW CART */}

          <Link
            to="/cart"
            className="product-view-cart-btn"
          >
            View shopping cart
          </Link>

        </section>

      </div>

    </section>
  );
}

// ========================================
// MAIN PRODUCT PAGE
// ========================================

export default function Product({ add }) {
  const { slug } = useParams();

  const [
    product,
    error,
    loading,
    retry,
  ] = useData(
    slug
      ? `/products/${encodeURIComponent(slug)}`
      : null
  );

  // ========================================
  // INVALID PRODUCT URL
  // ========================================

  if (!slug) {
    return (
      <section className="stack">
        <EmptyState
          title="Product unavailable"
          message="A product could not be selected."
        />

        <Link className="btn" to="/shop">
          Browse sweets
        </Link>
      </section>
    );
  }

  // ========================================
  // LOADING STATE
  // ========================================

  if (loading) {
    return <ProductDetailsSkeleton />;
  }

  // ========================================
  // API ERROR
  // ========================================

  if (error) {
    return (
      <section className="stack">
        <ErrorState
          title="Unable to load product"
          message={error}
          onRetry={retry}
        />

        <Link className="btn" to="/shop">
          Back to Shop
        </Link>
      </section>
    );
  }

  // ========================================
  // INVALID PRODUCT RESPONSE
  // ========================================

  if (
    !product ||
    typeof product !== "object" ||
    Array.isArray(product) ||
    !product._id
  ) {
    return (
      <section className="stack">
        <ErrorState
          title="Product unavailable"
          message="The requested product could not be loaded."
          onRetry={retry}
        />

        <Link className="btn" to="/shop">
          Browse sweets
        </Link>
      </section>
    );
  }

  // ========================================
  // RENDER PRODUCT
  // ========================================

  return (
    <ProductContent
      key={`${slug}-${product._id}`}
      product={product}
      add={add}
    />
  );
}