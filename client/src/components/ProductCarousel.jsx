import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ProductCard from "./ProductCard";
import "./ProductCarousel.css";

/** Horizontal, native scroll-snap carousel. No cloned products or autoplay. */
export default function ProductCarousel({
  products,
  label = "Sweets carousel",
}) {
  const track = useRef(null);
  const id = useId();
  const [position, setPosition] = useState({
    start: true,
    end: true,
    index: 0,
  });
  const productKey = products.map((p) => p._id || p.slug).join("|");

  const update = useCallback(() => {
    const node = track.current;
    if (!node) return;
    const max = Math.max(0, node.scrollWidth - node.clientWidth);
    const slide = node.firstElementChild;
    const gap = parseFloat(getComputedStyle(node).columnGap) || 0;
    const step = (slide?.getBoundingClientRect().width || 1) + gap;
    const visibleIndex = Math.min(
      products.length - 1,
      Math.max(0, Math.round(node.scrollLeft / step)),
    );
    setPosition({
      start: node.scrollLeft < 3,
      end: max - node.scrollLeft < 3,
      index: visibleIndex,
    });
  }, [products.length]);

  useEffect(() => {
    const node = track.current;
    if (!node) return;
    const onScroll = () => update();
    node.addEventListener("scroll", onScroll, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(node);
    update();
    return () => {
      node.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, [update]);

  useEffect(() => {
    if (track.current) track.current.scrollLeft = 0;
    update();
  }, [productKey, update]);

  function move(direction) {
    const node = track.current;
    if (!node) return;
    const child = node.firstElementChild;
    if (!child) return;
    const gap = parseFloat(getComputedStyle(node).columnGap) || 0;
    const step = child.getBoundingClientRect().width + gap;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    node.scrollBy({
      left: step * direction,
      behavior: reduce ? "instant" : "smooth",
    });
  }

  if (!products.length) return null;

  return (
    <section
      className="bws-carousel"
      aria-label={label}
      aria-roledescription="carousel"
    >
      <div className="bws-carousel-toolbar">
        <span className="bws-carousel-progress" aria-live="polite">
          <span className="bws-carousel-index">
            {String(position.index + 1).padStart(2, "0")}
          </span>
          <span aria-hidden="true"> / </span>
          <span>{String(products.length).padStart(2, "0")}</span>
        </span>
        <div className="bws-carousel-controls">
          <button
            type="button"
            aria-label="Previous sweets"
            aria-controls={id}
            disabled={position.start}
            onClick={() => move(-1)}
          >
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Next sweets"
            aria-controls={id}
            disabled={position.end}
            onClick={() => move(1)}
          >
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div
        ref={track}
        id={id}
        className="bws-carousel-track"
        tabIndex={0}
        aria-label="Swipe or use arrow keys to browse sweets"
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            move(event.key === "ArrowRight" ? 1 : -1);
          }
        }}
      >
        {products.map((product, i) => (
          <div
            className="bws-carousel-slide"
            key={product._id || product.slug || i}
          >
            <ProductCard p={product} />
          </div>
        ))}
      </div>
    </section>
  );
}
