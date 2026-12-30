import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";

// ========================================
// TEST CONFIGURATION
// ========================================

const CLIENT_URL = new URL(
  process.env.TEST_CLIENT_URL || "http://localhost:5173",
);

if (!["localhost", "127.0.0.1", "[::1]"].includes(CLIENT_URL.hostname)) {
  throw new Error("Use a local development server.");
}

// ========================================
// MOCK CATEGORIES
// ========================================

const categories = [
  {
    _id: "000000000000000000000011",
    name: "Laddu",
    slug: "laddu",
  },
  {
    _id: "000000000000000000000012",
    name: "Barfi",
    slug: "barfi",
  },
  {
    _id: "000000000000000000000013",
    name: "Traditional",
    slug: "traditional",
  },
];

// ========================================
// MOCK PRODUCTS
// ========================================

const products = [
  {
    _id: "000000000000000000000031",

    name: "Besan Laddu",

    slug: "besan-laddu",

    category: categories[0]._id,

    image: "",

    veg: true,

    ingredients: ["Besan", "Ghee", "Sugar"],

    allergens: ["Milk"],

    origin: "India",

    variants: [
      {
        sku: "besan-250",

        weight: "250g",

        price: 150,
      },
    ],
  },
];

// ========================================
// BROWSER HELPER
// ========================================

async function withBrowser(callback, { mobile = false } = {}) {
  const browser = await chromium.launch({
    ...(process.env.TEST_CHROMIUM_PATH
      ? { executablePath: process.env.TEST_CHROMIUM_PATH }
      : {}),
    headless: process.env.HEADED !== "1",
  });

  try {
    const context = await browser.newContext({
      serviceWorkers: "block",

      viewport: mobile
        ? {
            width: 390,
            height: 844,
          }
        : {
            width: 1440,
            height: 900,
          },

      reducedMotion: "reduce",
    });

    // ====================================
    // MOCK ALL API REQUESTS
    // ====================================

    await context.route("**/*", async (route) => {
      const request = route.request();

      const url = new URL(request.url());

      const method = request.method();

      // Allow local frontend assets only.

      if (!url.pathname.startsWith("/api/v1/")) {
        if (
          url.origin === CLIENT_URL.origin &&
          ["GET", "HEAD"].includes(method) &&
          !url.pathname.startsWith("/api/")
        ) {
          return route.continue();
        }

        return route.abort();
      }

      const path = url.pathname.slice("/api/v1".length);

      const headers = {
        "Access-Control-Allow-Origin": CLIENT_URL.origin,

        "Access-Control-Allow-Credentials": "true",

        "Access-Control-Allow-Headers": "Content-Type, Authorization",

        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      };

      // HANDLE PREFLIGHT REQUESTS

      if (method === "OPTIONS") {
        return route.fulfill({
          status: 204,
          headers,
        });
      }

      // RESPONSE HELPER

      const respond = (status, body) =>
        route.fulfill({
          status,

          headers,

          contentType: "application/json",

          body: JSON.stringify(body),
        });

      const success = (data) =>
        respond(200, {
          success: true,
          data,
        });

      // ==================================
      // MOCK GUEST SESSION
      // ==================================

      if (path === "/auth/refresh") {
        return respond(401, {
          success: false,

          message: "Session expired",
        });
      }

      // ==================================
      // MOCK CATEGORIES
      // ==================================

      if (path === "/categories" && method === "GET") {
        return success(categories);
      }

      // ==================================
      // MOCK PRODUCTS
      // ==================================

      if (path === "/products" && method === "GET") {
        const category = url.searchParams.get("category");

        const rows = category
          ? products.filter((product) => product.category === category)
          : products;

        return success({
          items: rows,

          total: rows.length,

          page: 1,

          pages: 1,
        });
      }

      // ==================================
      // MOCK BRANCHES
      // ==================================

      if (path === "/branches" && method === "GET") {
        return success([]);
      }

      // BLOCK ALL OTHER API REQUESTS

      return respond(404, {
        success: false,

        message: "Mock endpoint unavailable",
      });
    });

    // ====================================
    // CREATE PAGE
    // ====================================

    const page = await context.newPage();

    page.setDefaultTimeout(10000);

    const browserErrors = [];

    page.on("pageerror", (error) => {
      browserErrors.push(error.message);
    });

    const response = await page.goto(CLIENT_URL.href);

    assert.ok(response?.ok(), "Client development server unavailable");

    // RUN TEST

    await callback(page);

    // CHECK JAVASCRIPT ERRORS

    assert.deepEqual(browserErrors, [], "Unexpected browser JavaScript errors");
  } finally {
    await browser.close();
  }
}

// ========================================
// TEST HELPER
// ========================================

async function visible(locator) {
  await locator.waitFor({
    state: "visible",
  });
}

// ========================================
// TEST 1 — HOMEPAGE HERO
// ========================================

test(
  "Home: premium hero is visible",

  { timeout: 45000 },

  async () => {
    await withBrowser(async (page) => {
      await visible(
        page.getByRole("heading", {
          name: "Tradition in every bite.",
          exact: true,
        }),
      );

      await visible(
        page.getByRole("link", {
          name: "Explore sweets",
          exact: true,
        }),
      );
    });
  },
);

// ========================================
// TEST 2 — DYNAMIC CATEGORIES
// ========================================

test(
  "Home: dynamic categories are displayed",

  { timeout: 45000 },

  async () => {
    await withBrowser(async (page) => {
      const categorySection = page.locator("#home-categories");

      await visible(
        categorySection.getByRole("heading", {
          name: "Shop by category",
          exact: true,
        }),
      );

      for (const category of categories) {
        const link = categorySection.getByRole("link", {
          name: category.name,
          exact: true,
        });

        await visible(link);

        assert.equal(
          await link.getAttribute("href"),

          `/shop?category=${category._id}`,
        );
      }
    });
  },
);

// ========================================
// TEST 3 — CUSTOMER FEATURES
// ========================================

test(
  "Home: customer shopping services are displayed",

  { timeout: 45000 },

  async () => {
    await withBrowser(async (page) => {
      await visible(
        page.getByRole("heading", {
          name: "Every Celebration",
          exact: true,
        }),
      );

      await visible(
        page.getByRole("heading", {
          name: "Local Delivery",
          exact: true,
        }),
      );

      await visible(
        page.getByRole("heading", {
          name: "Order Tracking",
          exact: true,
        }),
      );
    });
  },
);

// ========================================
// TEST 4 — SHOP NAVIGATION
// ========================================

test(
  "Home: Explore sweets opens shop page",

  { timeout: 45000 },

  async () => {
    await withBrowser(async (page) => {
      await page
        .getByRole("link", {
          name: "Explore sweets",
          exact: true,
        })
        .click();

      await page.waitForURL("**/shop");

      assert.equal(
        new URL(page.url()).pathname,

        "/shop",
      );
    });
  },
);

// ========================================
// TEST 5 — MOBILE RESPONSIVENESS
// ========================================

test(
  "Home: mobile layout has no horizontal overflow",

  { timeout: 45000 },

  async () => {
    await withBrowser(
      async (page) => {
        await visible(
          page.getByRole("heading", {
            name: "Tradition in every bite.",
            exact: true,
          }),
        );

        await visible(
          page.locator("#home-categories").getByRole("link", {
            name: "Laddu",
            exact: true,
          }),
        );

        const hasOverflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth > window.innerWidth + 2;
        });

        assert.equal(
          hasOverflow,

          false,

          "Horizontal mobile overflow detected",
        );
      },

      {
        mobile: true,
      },
    );
  },
);

// ========================================
// END OF HOMEPAGE TESTS
// ========================================

test(
  "Home revision: navigation, category photos, three bottom photos and legal footer",
  { timeout: 45000 },
  async () => {
    await withBrowser(async (page) => {
      const desktopNav = page.getByRole("navigation", {
        name: "Main navigation",
      });
      for (const name of [
        "Home",
        "Shop",
        "Categories",
        "Our Story",
        "Orders",
        "Contact",
      ]) {
        await visible(desktopNav.getByRole("link", { name, exact: true }));
      }
      const categoryPhotos = page.locator(
        "#home-categories .bws-category-card img",
      );
      await categoryPhotos.first().scrollIntoViewIfNeeded();
      await page.waitForFunction(
        () =>
          [
            ...document.querySelectorAll(
              "#home-categories .bws-category-card img",
            ),
          ].length === 3 &&
          [
            ...document.querySelectorAll(
              "#home-categories .bws-category-card img",
            ),
          ].every((img) => img.complete && img.naturalWidth > 0),
      );
      await desktopNav
        .getByRole("link", { name: "Our Story", exact: true })
        .click();
      await page.waitForURL("**/#home-story");
      assert.equal(await page.locator(".bws-story-card > img").count(), 3);
      await page.locator(".bws-story-grid").scrollIntoViewIfNeeded();
      await page.waitForFunction(() =>
        [...document.querySelectorAll(".bws-story-card > img")].every(
          (img) => img.complete && img.naturalWidth > 0,
        ),
      );
      await desktopNav
        .getByRole("link", { name: "Contact", exact: true })
        .click();
      await page.waitForURL("**/#contact");
      await visible(
        page
          .locator("footer")
          .getByRole("heading", { name: "Contact & delivery" }),
      );
      for (const path of ["privacy", "terms", "refund", "shipping"]) {
        assert.equal(
          await page.locator(`footer a[href="/policy/${path}"]`).count(),
          1,
        );
      }
    });
  },
);

test(
  "Home revision: mobile menu has all six navigation destinations",
  { timeout: 45000 },
  async () => {
    await withBrowser(
      async (page) => {
        await page
          .getByRole("button", { name: "Open navigation menu" })
          .click();
        const nav = page.getByRole("navigation", {
          name: "Mobile navigation",
          exact: true,
        });
        for (const name of [
          "Home",
          "Shop Sweets",
          "Categories",
          "Our Story",
          "My Orders",
          "Contact",
        ]) {
          await visible(nav.getByRole("link", { name, exact: true }));
        }
        await nav
          .getByRole("link", { name: "Categories", exact: true })
          .click();
        await page.waitForURL("**/#home-categories");
        assert.equal(await page.locator("dialog[open]").count(), 0);
      },
      { mobile: true },
    );
  },
);
