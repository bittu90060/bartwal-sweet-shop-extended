import React, {
  useState,
  useEffect,
} from "react";

import {
  useSearchParams,
} from "react-router-dom";

import {
  Search,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import useData from "../hooks/useData";

import ProductCard from "../components/ProductCard";

import {
  ProductSkeleton,
  ErrorState,
  EmptyState,
} from "../components/Feedback";

import "./Shop.css";

// ========================================
// PAGINATION CONFIGURATION
// ========================================

const PAGE_SIZE = 12;

// ========================================
// SHOP PAGE
// ========================================

export default function Shop() {
  const [q, Q] = useSearchParams();

  const urlSearch = q.get("search") || "";

  const [search, S] = useState(urlSearch);

  // ========================================
  // SYNC SEARCH WITH URL
  // ========================================

  useEffect(() => {
    S(urlSearch);

  }, [urlSearch]);

  // ========================================
  // DEBOUNCED PRODUCT SEARCH
  // ========================================

  useEffect(() => {
    const timer = setTimeout(() => {
      const value = search.trim();

      if (
        value !== (q.get("search") || "")
      ) {
        const next = new URLSearchParams(q);

        if (value) {
          next.set("search", value);
        } else {
          next.delete("search");
        }

        next.delete("page");

        Q(next, {
          replace: true,
        });
      }
    }, 350);

    return () => clearTimeout(timer);

  }, [
    search,
    q,
    Q,
  ]);

  // ========================================
  // LOAD PRODUCTS
  // ========================================

  const [
    data,
    error,
    loading,
    retry,
  ] = useData(
    "/products?" + q.toString()
  );

  // ========================================
  // LOAD CATEGORIES
  // ========================================

  const [
    cats,
    categoryError,
    categoryLoading,
    retryCategories,
  ] = useData("/categories");

  // ========================================
  // VALIDATE API RESPONSE
  // ========================================

  const products = Array.isArray(data?.items)
    ? data.items.filter(
        (item) =>
          item &&
          typeof item === "object"
      )
    : [];

  const categories = Array.isArray(cats)
    ? cats.filter(
        (item) =>
          item &&
          item._id &&
          item.name
      )
    : [];

  const productError =
    error ||

    (
      !loading &&
      !Array.isArray(data?.items)

        ? "Invalid product response. Please try again."

        : ""
    );

  const categoryMessage =
    categoryError ||

    (
      !categoryLoading &&
      !Array.isArray(cats)

        ? "Unable to load categories."

        : ""
    );

  // ========================================
  // PAGINATION
  // ========================================

  const requestedPage = Number(
    q.get("page") || 1
  );

  const currentPage =
    Number.isSafeInteger(requestedPage) &&
    requestedPage >= 1

      ? requestedPage

      : 1;

  const total =
    Number.isFinite(data?.total) &&
    data.total >= 0

      ? data.total

      : products.length;

  const totalPages = Math.max(
    1,

    Math.ceil(total / PAGE_SIZE)
  );

  // ========================================
  // UPDATE FILTER OR PAGE
  // ========================================

  function change(key, value) {
    const next = new URLSearchParams(q);

    if (
      String(value || "") ===
      (q.get(key) || "")
    ) {
      return;
    }

    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }

    if (key !== "page") {
      next.delete("page");
    }

    Q(next);
  }

  // ========================================
  // CLEAR FILTERS
  // ========================================

  function resetFilters() {
    S("");

    Q(new URLSearchParams());
  }

  const hasFilters =
    Boolean(q.toString()) ||
    Boolean(search.trim());

  const selectedCategory =
    q.get("category") || "";

  const selectedCategoryExists =
    categories.some(
      (category) =>
        String(category._id) ===
        selectedCategory
    );

  // ========================================
  // SHOP USER INTERFACE
  // ========================================

  return (
    <section className="bws-shop">

      {/* ==================================
          SHOP HEADER
      ================================== */}

      <div className="bws-shop-header">

        <div>

          <h2>Our sweets</h2>

          {!loading && !productError && (

            <p>

              {total}{" "}

              {total === 1
                ? "product"
                : "products"} available

            </p>

          )}

        </div>

        {hasFilters && (

          <button
            type="button"
            className="bws-reset-button"
            onClick={resetFilters}
          >

            Clear filters

          </button>

        )}

      </div>

      {/* ==================================
          PRODUCT FILTER PANEL
      ================================== */}

      <div className="bws-shop-filter-panel">

        <div className="bws-filter-title">

          <SlidersHorizontal
            size={19}
            aria-hidden="true"
          />

          <h3>Filter products</h3>

        </div>

        <div className="bws-shop-filters">

          {/* SEARCH */}

          <div className="bws-search-field">

            <Search
              size={18}
              aria-hidden="true"
            />

            <input
              type="search"
              placeholder="Search sweets"
              aria-label="Search sweets"
              value={search}
              onChange={(event) =>
                S(event.target.value)
              }
            />

          </div>

          {/* CATEGORY FILTER */}

          <select
            aria-label="Product category"
            value={selectedCategory}
            disabled={
              categoryLoading ||
              Boolean(categoryMessage)
            }
            onChange={(event) =>
              change(
                "category",

                event.target.value
              )
            }
          >

            <option value="">

              {categoryLoading
                ? "Loading categories..."
                : "All categories"}

            </option>

            {selectedCategory &&
              !selectedCategoryExists && (

                <option value={selectedCategory}>

                  Selected category

                </option>

              )}

            {categories.map((category) => (

              <option
                key={category._id}
                value={category._id}
              >

                {category.name}

              </option>

            ))}

          </select>

          {/* ORIGIN FILTER */}

          <input
            key={`origin-${q.get("origin") || ""}`}
            type="text"
            placeholder="Origin state"
            aria-label="Origin state"
            defaultValue={
              q.get("origin") || ""
            }
            onBlur={(event) =>
              change(
                "origin",

                event.target.value.trim()
              )
            }
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.currentTarget.blur();
              }
            }}
          />

          {/* MAXIMUM PRICE FILTER */}

          <input
            key={`max-${q.get("max") || ""}`}
            type="number"
            min="0"
            placeholder="Max price"
            aria-label="Maximum product price"
            defaultValue={
              q.get("max") || ""
            }
            onBlur={(event) => {
              const value =
                event.target.value;

              if (
                value === "" ||

                (
                  Number.isFinite(Number(value)) &&
                  Number(value) >= 0
                )
              ) {
                change("max", value);

              } else {
                event.target.value =
                  q.get("max") || "";
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.currentTarget.blur();
              }
            }}
          />

          {/* SUGAR FREE FILTER */}

          <select
            aria-label="Sugar free filter"
            value={q.get("sugarFree") || ""}
            onChange={(event) =>
              change(
                "sugarFree",

                event.target.value
              )
            }
          >

            <option value="">
              All sweets
            </option>

            <option value="true">
              Sugar free
            </option>

          </select>

        </div>

        {/* CATEGORY ERROR RECOVERY */}

        {categoryMessage && (

          <div
            className="bws-shop-error"
            role="alert"
          >

            <p>{categoryMessage}</p>

            <button
              type="button"
              className="bws-reset-button"
              onClick={retryCategories}
            >

              Retry categories

            </button>

          </div>

        )}

      </div>

      {/* ==================================
          GLOBAL LOADING SKELETON
      ================================== */}

      {loading && (

        <>

          <p className="bws-shop-loading">

            Loading sweets...

          </p>

          <ProductSkeleton count={8} />

        </>

      )}

      {/* ==================================
          API ERROR AND RETRY
      ================================== */}

      {!loading && productError && (

        <ErrorState
          title="Unable to load products"
          message={productError}
          onRetry={retry}
        />

      )}

      {/* ==================================
          EMPTY PRODUCT STATE
      ================================== */}

      {!loading &&
        !productError &&
        products.length === 0 && (

          <EmptyState
            title="No sweets found"
            message={
              hasFilters

                ? "Try changing your search or filters."

                : "No sweets are currently available."
            }
            actionLabel={
              hasFilters

                ? "Clear filters"

                : "Refresh products"
            }
            onAction={
              hasFilters

                ? resetFilters

                : retry
            }
          />

        )}

      {/* ==================================
          PRODUCT GRID
      ================================== */}

      {!loading &&
        !productError &&
        products.length > 0 && (

          <div className="bws-shop-grid">

            {products.map((product) => (

              <ProductCard
                key={product._id}
                p={product}
              />

            ))}

          </div>

        )}

      {/* ==================================
          PAGINATION
      ================================== */}

      {!loading &&
        !productError &&

        (
          totalPages > 1 ||
          currentPage > 1
        ) && (

          <nav
            className="bws-shop-pagination"
            aria-label="Product pagination"
          >

            {/* PREVIOUS PAGE */}

            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() =>
                change(
                  "page",

                  String(currentPage - 1)
                )
              }
            >

              <ChevronLeft
                size={18}
                aria-hidden="true"
              />

              Previous

            </button>

            {/* CURRENT PAGE */}

            <span className="bws-page-number">

              Page {currentPage} of {totalPages}

            </span>

            {/* NEXT PAGE */}

            <button
              type="button"
              disabled={
                currentPage >= totalPages
              }
              onClick={() =>
                change(
                  "page",

                  String(currentPage + 1)
                )
              }
            >

              Next

              <ChevronRight
                size={18}
                aria-hidden="true"
              />

            </button>

          </nav>

        )}

    </section>
  );
}