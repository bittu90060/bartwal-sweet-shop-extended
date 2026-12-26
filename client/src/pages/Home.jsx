
import React, { useState } from "react";

import { Link } from "react-router-dom";

import {
  ArrowRight,
  ArrowUpRight,
  Gift,
  MapPin,
  PackageCheck,
} from "lucide-react";

import useData from "../hooks/useData";

import Shop from "./Shop";

import "./Home.css";

// ========================================
// OPTIONAL CUSTOM HERO IMAGE
// ========================================

// To use a custom image, place it inside:
// client/public/images/home-hero.webp
//
// Then change the following value to:
// "/images/home-hero.webp"

const CUSTOM_HERO_IMAGE = "/images/home-hero.jpg";

// ========================================
// HOME FEATURES
// ========================================

const FEATURES = [
  {
    icon: Gift,
    title: "Every Celebration",
    description: "Discover traditional Indian sweets.",
    link: "/shop",
  },
  {
    icon: MapPin,
    title: "Local Delivery",
    description: "Check availability for your address.",
    link: "/shop",
  },
  {
    icon: PackageCheck,
    title: "Order Tracking",
    description: "Follow your order's delivery status.",
    link: "/orders",
  },
];

// ========================================
// HOMEPAGE COMPONENT
// ========================================

export default function Home() {

  // ======================================
  // LOAD CATEGORIES AND PRODUCTS
  // ======================================

  const [cats] = useData("/categories");

  const [productData] = useData("/products");

  const [failedImage, setFailedImage] = useState("");

  const categories = Array.isArray(cats)
    ? cats
    : [];

  // Support existing paginated product response

  const products = Array.isArray(productData)
    ? productData
    : Array.isArray(productData?.items)
      ? productData.items
      : Array.isArray(productData?.products)
        ? productData.products
        : [];

  // ======================================
  // SELECT EXISTING CATALOG IMAGE
  // ======================================

  const heroProduct = products.find(
    (product) =>
      typeof product?.image === "string" &&
      product.image.trim()
  );

  const heroImage =
    CUSTOM_HERO_IMAGE ||
    heroProduct?.image ||
    "";

  const showHeroImage =
    Boolean(heroImage) &&
    heroImage !== failedImage;

  // ======================================
  // HOMEPAGE UI
  // ======================================

  return (
    <div className="bws-home">

      {/* ==================================
          PREMIUM HERO SECTION
      ================================== */}

      <section
        className={
          `bws-hero ${showHeroImage ? "bws-hero-with-image" : ""}`
        }
        aria-labelledby="home-hero-title"
      >

        {/* HERO CONTENT */}

        <div className="bws-hero-content">

          <div className="bws-hero-location">

            <MapPin
              size={16}
              aria-hidden="true"
            />

            <span>
              DEHRADUN • HARIDWAR
            </span>

          </div>

          <h1 id="home-hero-title">
            Tradition in every bite.
          </h1>

          <p className="bws-hero-description">
            Discover the authentic taste of
            Indian sweets, made for every
            celebration.
          </p>

          <div className="bws-hero-actions">

            <Link
              className="bws-primary-button"
              to="/shop"
            >
              Explore sweets

              <ArrowRight
                size={19}
                aria-hidden="true"
              />

            </Link>

            <a
              className="bws-secondary-button"
              href="#home-categories"
            >
              Browse categories
            </a>

          </div>

        </div>

        {/* HERO PRODUCT IMAGE */}

        {showHeroImage && (

          <div className="bws-hero-visual">

            <img
              src={heroImage}
              alt={
                CUSTOM_HERO_IMAGE
                  ? "Traditional Indian sweets"
                  : heroProduct?.name ||
                    "Bartwal Sweet Shop sweets"
              }
              fetchPriority="high"
              onError={() =>
                setFailedImage(heroImage)
              }
            />

          </div>

        )}

      </section>

      {/* ==================================
          CUSTOMER FEATURES
      ================================== */}

      <section
        className="bws-features"
        aria-label="Shopping services"
      >

        {FEATURES.map((feature) => {

          const Icon = feature.icon;

          return (

            <Link
              key={feature.title}
              to={feature.link}
              className="bws-feature-card"
            >

              <div className="bws-feature-icon">

                <Icon
                  size={25}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />

              </div>

              <div className="bws-feature-content">

                <h2>
                  {feature.title}
                </h2>

                <p>
                  {feature.description}
                </p>

              </div>

            </Link>

          );

        })}

      </section>

      {/* ==================================
          DYNAMIC PRODUCT CATEGORIES
      ================================== */}

      <section
        id="home-categories"
        className="bws-categories-section"
        aria-labelledby="home-category-title"
      >

        <div className="bws-section-header">

          <div>

            <h2 id="home-category-title">
              Shop by category
            </h2>

            <p>
              Find your favourite traditional sweets.
            </p>

          </div>

          <Link
            to="/shop"
            className="bws-text-link"
          >
            View all sweets

            <ArrowRight
              size={17}
              aria-hidden="true"
            />

          </Link>

        </div>

        {categories.length > 0 ? (

          <div className="bws-category-grid">

            {categories.map((category) => (

              <Link
                key={category._id}
                to={
                  `/shop?category=${encodeURIComponent(category._id)}`
                }
                className="bws-category-card"
              >

                <span>
                  {category.name}
                </span>

                <ArrowUpRight
                  size={18}
                  aria-hidden="true"
                />

              </Link>

            ))}

          </div>

        ) : (

          <div className="bws-category-empty">

            <Link
              to="/shop"
              className="bws-outline-button"
            >
              Browse all sweets
            </Link>

          </div>

        )}

      </section>

      {/* ==================================
          EXISTING PRODUCT SHOP

          Preserve existing filters, products,
          pagination and product navigation.
      ================================== */}

      <section
        id="home-collection"
        className="bws-collection"
        aria-label="Sweet collection"
      >

        <Shop />

      </section>

      {/* ==================================
          DELIVERY AND ORDER TRACKING CTA
      ================================== */}

      <section className="bws-bottom-banner">

        <div>

          <h2>
            Sweets for your special moments.
          </h2>

          <p>
            Explore our collection and check
            delivery availability for your address.
          </p>

        </div>

        <Link
          to="/shop"
          className="bws-primary-button"
        >

          Shop now

          <ArrowRight
            size={18}
            aria-hidden="true"
          />

        </Link>

      </section>

    </div>
  );

}
