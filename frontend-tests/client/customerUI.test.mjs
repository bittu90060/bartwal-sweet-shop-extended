import test from "node:test";

import assert from "node:assert/strict";

import {
  IDS,
  withUI,
  visible,
  hidden,
  noOverflow,
} from "../fixtures/uiMock.mjs";

// ========================================
// CUSTOMER TEST RUNNER
// ========================================

function run(name, callback, options = {}) {
  return test(
    name,

    { timeout: 45000 },

    () =>
      withUI(
        "client",

        null,

        callback,

        options,
      ),
  );
}

// ========================================
// TEST 1 — PRODUCT LIST
// ========================================

run(
  "Shop displays premium product cards",

  async ({ page, goto }) => {
    await goto("/shop");

    await visible(
      page.getByRole("heading", {
        name: "Our sweets",

        exact: true,
      }),
    );

    await visible(
      page.getByRole("heading", {
        name: "Besan Laddu",

        exact: true,
      }),
    );

    assert.equal(
      await page.locator(".bws-product-card").count(),

      12,
    );
  },
);

// ========================================
// TEST 2 — PRODUCT SEARCH
// ========================================

run(
  "Shop search filters products correctly",

  async ({ page, goto }) => {
    await goto("/shop");

    await visible(
      page.getByRole("heading", {
        name: "Besan Laddu",
      }),
    );

    await page
      .getByRole("searchbox", {
        name: "Search sweets",
      })
      .fill("Kaju Barfi");

    await page.waitForURL(
      (url) => url.searchParams.get("search") === "Kaju Barfi",
    );

    await visible(
      page.getByRole("heading", {
        name: "Kaju Barfi",

        exact: true,
      }),
    );

    await hidden(
      page.getByRole("heading", {
        name: "Besan Laddu",

        exact: true,
      }),
    );
  },
);

// ========================================
// TEST 3 — CATEGORY FILTER
// ========================================

run(
  "Shop category filter displays correct sweets",

  async ({ page, goto }) => {
    await goto("/shop");

    await page.getByLabel("Product category").selectOption(IDS.barfi);

    await visible(
      page.getByRole("heading", {
        name: "Kaju Barfi",

        exact: true,
      }),
    );

    await hidden(
      page.getByRole("heading", {
        name: "Besan Laddu",

        exact: true,
      }),
    );
  },
);

// ========================================
// TEST 4 — MAXIMUM PRICE
// ========================================

run(
  "Shop maximum price filter works",

  async ({ page, goto }) => {
    await goto("/shop");

    const price = page.getByLabel("Maximum product price");

    await price.fill("150");

    await price.press("Tab");

    await page.waitForURL((url) => url.searchParams.get("max") === "150");

    await visible(
      page.getByRole("heading", {
        name: "Besan Laddu",

        exact: true,
      }),
    );

    await hidden(
      page.getByRole("heading", {
        name: "Kaju Barfi",

        exact: true,
      }),
    );
  },
);

// ========================================
// TEST 5 — EMPTY STATE
// ========================================

run(
  "Shop empty state and clear filters work",

  async ({ page, goto }) => {
    await goto("/shop?search=UnknownSweetXYZ");

    await visible(
      page.getByRole("heading", {
        name: "No sweets found",

        exact: true,
      }),
    );

    await page
      .locator(".bws-feedback-state")
      .getByRole("button", {
        name: "Clear filters",
      })
      .click();

    await visible(
      page.getByRole("heading", {
        name: "Besan Laddu",

        exact: true,
      }),
    );
  },
);

// ========================================
// TEST 6 — PAGINATION
// ========================================

run(
  "Shop pagination displays next products",

  async ({ page, goto }) => {
    await goto("/shop");

    await visible(
      page.getByText(
        "Page 1 of 2",

        { exact: true },
      ),
    );

    await page
      .getByRole("button", {
        name: "Next",

        exact: true,
      })
      .click();

    await visible(
      page.getByText(
        "Page 2 of 2",

        { exact: true },
      ),
    );

    assert.equal(
      await page.locator(".bws-product-card").count(),

      3,
    );

    assert.equal(
      await page
        .getByRole("button", {
          name: "Next",

          exact: true,
        })
        .isDisabled(),

      true,
    );
  },
);

// ========================================
// TEST 7 — LOADING SKELETON
// ========================================

run(
  "Shop displays animated loading skeletons",

  async ({ page, fake, goto }) => {
    fake.delayNext(
      "/products",

      2000,
    );

    await goto("/shop");

    await visible(page.locator(".bws-product-skeleton-grid"));

    await visible(
      page.getByRole("heading", {
        name: "Besan Laddu",

        exact: true,
      }),
    );

    await hidden(page.locator(".bws-product-skeleton-grid"));
  },
);

// ========================================
// TEST 8 — API ERROR AND RETRY
// ========================================

run(
  "Shop recovers after a temporary API error",

  async ({ page, fake, goto }) => {
    fake.failNext("/products", 500);

    await goto("/shop");

    await visible(
      page.getByRole("heading", {
        name: "Unable to load products",

        exact: true,
      }),
    );

    await visible(page.locator(".bws-toast-error"));

    await page
      .getByRole("button", {
        name: "Try Again",

        exact: true,
      })
      .click();

    await visible(
      page.getByRole("heading", {
        name: "Besan Laddu",

        exact: true,
      }),
    );
  },
);

// ========================================
// TEST 9 — PRODUCT DETAILS AND VARIANTS
// ========================================

run(
  "Product details display information and selected price",

  async ({ page, goto }) => {
    await goto("/product/besan-laddu");

    await visible(
      page.getByRole("heading", {
        name: "Besan Laddu",

        exact: true,
      }),
    );

    // VERIFY INGREDIENTS

    await visible(page.getByText(/Ingredients:.*Besan/));

    // VERIFY ALLERGENS

    await visible(page.getByText(/Allergens:.*Milk/));

    // SELECT 500G PRODUCT VARIANT

    const variant = page.getByLabel("Select package size");

    await variant.selectOption("besan-500");

    assert.equal(
      await variant.inputValue(),

      "besan-500",
    );

    // VERIFY SELECTED PRICE
    // Accept ₹300 or ₹300.00.

    await visible(
      page.getByRole("heading", {
        name: /^₹\s*300(?:\.00)?$/,
      }),
    );
  },
);
// ========================================
// TEST 10 — IMAGE FALLBACK
// ========================================

run(
  "Product image fallback is displayed",

  async ({ page, goto }) => {
    await goto("/product/besan-laddu");

    await visible(
      page.getByText(
        "Image unavailable",

        { exact: true },
      ),
    );
  },
);

// ========================================
// TEST 11 — ADD TO CART TOAST
// ========================================

run(
  "Adding product displays success toast and saves variant",

  async ({ page, goto }) => {
    await goto("/product/besan-laddu");

    await page.getByLabel("Select package size").selectOption("besan-500");

    await page
      .getByRole("button", {
        name: "Add to cart",

        exact: true,
      })
      .click();

    await visible(
      page
        .locator(".bws-toast-success")
        .getByText("Product added to cart successfully."),
    );

    await page.waitForFunction(() => {
      const cart = JSON.parse(localStorage.getItem("cart") || "[]");

      return cart.some((item) => item.sku === "besan-500" && item.qty === 1);
    });

    const cart = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("cart")),
    );

    assert.equal(
      cart[0].sku,

      "besan-500",
    );
  },
);

// ========================================
// TEST 12 — MAXIMUM QUANTITY
// ========================================

run(
  "Cart prevents quantity exceeding 20",

  async ({ page, goto }) => {
    await page.addInitScript(
      ({ product }) => {
        localStorage.setItem(
          "cart",

          JSON.stringify([
            {
              product,

              sku: "besan-250",

              qty: 20,
            },
          ]),
        );
      },

      {
        product: IDS.product,
      },
    );

    await goto("/product/besan-laddu");

    await page
      .getByRole("button", {
        name: "Add to cart",

        exact: true,
      })
      .click();

    await visible(
      page
        .locator(".bws-toast-warning")
        .getByText("Maximum quantity of 20 reached."),
    );

    const cart = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("cart")),
    );

    assert.equal(
      cart[0].qty,

      20,
    );
  },
);

// ========================================
// TEST 13 — CART PERSISTENCE
// ========================================

run(
  "Cart persists after browser reload",

  async ({ page, goto }) => {
    await goto("/product/besan-laddu");

    await page
      .getByRole("button", {
        name: "Add to cart",

        exact: true,
      })
      .click();

    await page.waitForFunction(() => {
      const items = JSON.parse(localStorage.getItem("cart") || "[]");

      return items.length === 1;
    });

    await goto("/cart");

    await visible(
      page.getByRole("heading", {
        name: "Shopping Cart",
      }),
    );

    await page.reload();

    await visible(
      page
        .getByText(
          "besan-250",

          { exact: false },
        )
        .first(),
    );

    const cart = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("cart")),
    );

    assert.equal(cart.length, 1);

    assert.equal(cart[0].qty, 1);
  },
);

// ========================================
// TEST 14 — MOBILE RESPONSIVENESS
// ========================================

// ========================================
// TEST 14 — MOBILE RESPONSIVENESS
// ========================================

run(
  "Mobile shop, product and cart fit the viewport",

  async ({ page, goto }) => {
    // ====================================
    // MOBILE SHOP PAGE
    // ====================================

    await goto("/shop");

    await visible(
      page.getByRole("heading", {
        name: "Besan Laddu",

        exact: true,
      }),
    );

    await noOverflow(page);
    const slideWidth = await page
      .locator(".bws-carousel-slide")
      .first()
      .evaluate((el) => el.getBoundingClientRect().width);
    assert.ok(
      slideWidth >= 200,
      "Mobile carousel cards must have readable width",
    );

    // ====================================
    // MOBILE PRODUCT DETAILS
    // ====================================

    await goto("/product/besan-laddu");

    await visible(
      page.getByRole("heading", {
        name: "Besan Laddu",

        exact: true,
      }),
    );

    await noOverflow(page);

    // ====================================
    // ADD PRODUCT TO CART
    // ====================================

    await page
      .getByRole("button", {
        name: "Add to cart",

        exact: true,
      })
      .click();

    // WAIT UNTIL CART DATA IS SAVED

    await page.waitForFunction(() => {
      const cart = JSON.parse(localStorage.getItem("cart") || "[]");

      return cart.some((item) => item.sku === "besan-250" && item.qty === 1);
    });

    // ====================================
    // MOBILE CART PAGE
    // ====================================

    await goto("/cart");

    await visible(
      page.getByRole("heading", {
        name: "Shopping Cart",

        exact: true,
      }),
    );

    await visible(
      page
        .getByText(
          "besan-250",

          { exact: false },
        )
        .first(),
    );

    await noOverflow(page);

    // ====================================
    // VERIFY MOBILE VIEWPORT
    // ====================================

    const width = await page.evaluate(() => window.innerWidth);

    assert.equal(
      width,

      390,
    );
  },

  {
    viewport: {
      width: 390,

      height: 844,
    },
  },
);
// Design revision: keyboard and arrow movement without duplicating inventory.
run(
  "Shop carousel advances and keeps all current-page cards",
  async ({ page, goto }) => {
    await goto("/shop");
    await visible(
      page.getByRole("heading", { name: "Besan Laddu", exact: true }),
    );
    const carousel = page.getByRole("region", { name: "Shop sweets carousel" });
    const track = carousel.locator(".bws-carousel-track");
    const next = carousel.getByRole("button", { name: "Next sweets" });
    const previous = carousel.getByRole("button", { name: "Previous sweets" });
    assert.equal(await previous.isDisabled(), true);
    await next.click();
    await page.waitForFunction(
      () => document.querySelector(".bws-carousel-track").scrollLeft > 10,
    );
    await previous.click();
    await page.waitForFunction(
      () => document.querySelector(".bws-carousel-track").scrollLeft < 3,
    );
    await track.focus();
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(
      () => document.querySelector(".bws-carousel-track").scrollLeft > 10,
    );
    assert.equal(await track.locator(".bws-product-card").count(), 12);
  },
);
