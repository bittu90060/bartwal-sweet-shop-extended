import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Gift,
  MapPin,
  PackageCheck,
} from "lucide-react";
import useData from "../hooks/useData";
import ProductCarousel from "../components/ProductCarousel";
import { ProductSkeleton, ErrorState } from "../components/Feedback";
import "./Home.css";

const HERO_IMAGE = "/images/home-hero.jpg";
// Editorial category imagery is optional. Categories themselves always come from the API.
const CATEGORY_IMAGES = {
  laddu: "laddu",
  barfi: "barfi",
  "milk-sweets": "milk-sweets",
  "bengali-sweets": "bengali-sweets",
  halwa: "halwa",
  "dry-fruit": "dry-fruit",
  traditional: "traditional",
  festival: "festival",
};
const FEATURES = [
  {
    icon: Gift,
    title: "Every Celebration",
    description: "Discover traditional Indian sweets.",
    to: "/shop",
  },
  {
    icon: MapPin,
    title: "Local Delivery",
    description: "Check delivery availability for your address.",
    to: "/cart",
  },
  {
    icon: PackageCheck,
    title: "Order Tracking",
    description: "Follow your order’s delivery status.",
    to: "/orders",
  },
];

const STORIES = [
  {
    image: "/images/storefront/gifting.webp",
    title: "Gifts that delight",
    alt: "A gift box of assorted Indian mithai",
    text: "Find a sweet way to celebrate with the people you love.",
    link: "/shop",
  },
  {
    image: "/images/storefront/craft.webp",
    title: "Inspired by tradition",
    alt: "Traditional mithai and ingredients on a brass tray",
    text: "Explore classic flavours, ingredients and regional favourites.",
    link: "/shop",
  },
  {
    image: "/images/storefront/celebration.webp",
    title: "Make moments sweeter",
    alt: "Festive Indian sweets arranged with lamps and flowers",
    text: "Choose your favourites and check delivery at your address.",
    link: "/cart",
  },
];

function CategoryPhoto({ category, products }) {
  const slug = (category.slug || category.name || "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-");
  const productPhoto = products.find(
    (p) =>
      String(p.category?._id || p.category) === String(category._id) &&
      typeof p.image === "string" &&
      p.image,
  )?.image;
  const editorial = CATEGORY_IMAGES[slug];
  const source = editorial
    ? `/images/storefront/${editorial}.webp`
    : category.image || productPhoto || HERO_IMAGE;
  const [failed, setFailed] = useState(false);
  return (
    <img
      src={failed ? HERO_IMAGE : source}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

export default function Home() {
  const location = useLocation();
  const [cats, categoryError, categoriesLoading, retryCategories] =
    useData("/categories");
  const [productData, productError, productsLoading, retryProducts] =
    useData("/products");
  const categories = Array.isArray(cats)
    ? cats.filter((c) => c?._id && c?.name)
    : [];
  const products = Array.isArray(productData)
    ? productData
    : Array.isArray(productData?.items)
      ? productData.items
      : [];

  // Handle hash navigation from every route after this lazy page has mounted.
  useEffect(() => {
    const hash = location.hash.slice(1);
    if (!hash) return;
    const frame = requestAnimationFrame(() => {
      document.getElementById(hash)?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [location.hash, location.key]);

  return (
    <div className="bws-home">
      <div className="bws-home-container">
        <section className="bws-hero" aria-labelledby="home-hero-title">
          <div className="bws-hero-content">
            <div className="bws-hero-kicker">
              <span aria-hidden="true" /> Indian sweets &amp; mithai
            </div>
            <h1 id="home-hero-title">Tradition in every bite.</h1>
            <p className="bws-hero-description">
              From laddu to barfi, discover the rich taste of Indian sweets,
              made for every celebration.
            </p>
            <div className="bws-hero-actions">
              <Link className="bws-primary-button" to="/shop">
                Explore sweets <ArrowRight size={19} aria-hidden="true" />
              </Link>
              <Link className="bws-secondary-button" to="/#home-categories">
                Browse categories
              </Link>
            </div>
            <div className="bws-hero-delivery">
              <MapPin size={17} aria-hidden="true" /> Serving Dehradun &amp;
              Haridwar
            </div>
          </div>
          <div className="bws-hero-visual">
            <img
              src={HERO_IMAGE}
              alt="A beautiful assortment of traditional Indian sweets served on a festive platter"
              fetchPriority="high"
            />
          </div>
        </section>

        <section className="bws-features" aria-label="Shopping services">
          {FEATURES.map(({ icon: Icon, title, description, to }) => (
            <Link key={title} to={to} className="bws-feature-card">
              <span className="bws-feature-icon">
                <Icon size={25} strokeWidth={1.65} aria-hidden="true" />
              </span>
              <div>
                <h2>{title}</h2>
                <p>{description}</p>
              </div>
              <ArrowUpRight
                size={16}
                className="bws-feature-arrow"
                aria-hidden="true"
              />
            </Link>
          ))}
        </section>

        <section
          id="home-categories"
          className="bws-categories-section"
          aria-labelledby="home-category-title"
        >
          <div className="bws-section-header">
            <div>
              <h2 id="home-category-title">Shop by category</h2>
              <p>Find the mithai that makes your day.</p>
            </div>
            <Link to="/shop" className="bws-text-link">
              View all sweets <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          {categoriesLoading ? (
            <div
              className="bws-category-grid"
              role="status"
              aria-label="Loading categories"
            >
              {Array.from({ length: 8 }, (_, i) => (
                <div
                  key={i}
                  className="bws-category-skeleton"
                  aria-hidden="true"
                />
              ))}
            </div>
          ) : categoryError ? (
            <ErrorState
              title="Unable to load categories"
              message={categoryError}
              onRetry={retryCategories}
            />
          ) : categories.length ? (
            <div className="bws-category-grid">
              {categories.map((category) => (
                <Link
                  key={category._id}
                  to={`/shop?category=${encodeURIComponent(category._id)}`}
                  className="bws-category-card"
                >
                  <span className="bws-category-photo">
                    <CategoryPhoto
                      key={category._id}
                      category={category}
                      products={products}
                    />
                  </span>
                  <span className="bws-category-name">
                    {category.name}
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <Link className="bws-text-link" to="/shop">
              Browse all sweets <ArrowRight size={17} aria-hidden="true" />
            </Link>
          )}
        </section>

        <section
          id="home-collection"
          className="bws-collection"
          aria-labelledby="home-collection-title"
        >
          <div className="bws-section-header">
            <div>
              <h2 id="home-collection-title">Discover our sweets</h2>
              <p>Explore the collection, one delicious bite at a time.</p>
            </div>
            <Link to="/shop" className="bws-text-link">
              Shop all <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          {productsLoading ? (
            <ProductSkeleton count={4} />
          ) : productError ? (
            <ErrorState
              title="Unable to load products"
              message={productError}
              onRetry={retryProducts}
            />
          ) : products.length ? (
            <ProductCarousel
              products={products}
              label="Featured sweets carousel"
            />
          ) : (
            <p className="bws-collection-empty">
              No sweets are currently available.
            </p>
          )}
        </section>

        <section
          id="home-story"
          className="bws-story"
          aria-labelledby="home-story-title"
        >
          <div className="bws-section-header">
            <div>
              <h2 id="home-story-title">Sweeten every occasion</h2>
              <p>Discover the joy of sharing traditional Indian mithai.</p>
            </div>
          </div>
          <div className="bws-story-grid">
            {STORIES.map((item) => (
              <article className="bws-story-card" key={item.title}>
                <img
                  src={item.image}
                  alt={item.alt}
                  loading="lazy"
                  decoding="async"
                />
                <div className="bws-story-copy">
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                  <Link to={item.link} className="bws-text-link">
                    {item.link === "/cart"
                      ? "Check delivery"
                      : "Explore collection"}{" "}
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="bws-bottom-banner">
          <div>
            <h2>Bring a little sweetness home.</h2>
            <p>
              Browse the collection and check delivery availability for your
              address.
            </p>
          </div>
          <Link to="/shop" className="bws-primary-button">
            Shop now <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </section>
      </div>
    </div>
  );
}
