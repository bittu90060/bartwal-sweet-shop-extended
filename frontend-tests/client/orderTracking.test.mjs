
import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";

// ========================================
// TEST CONFIGURATION
// ========================================

const CLIENT_URL = new URL(
  process.env.TEST_CLIENT_URL ||
    "http://localhost:5173"
);

const ORDER_ID = "000000000000000000000051";
const OTHER_ID = "000000000000000000000052";

if (
  !["localhost", "127.0.0.1", "[::1]"].includes(
    CLIENT_URL.hostname
  )
) {
  throw new Error("Use a local development server.");
}

// ========================================
// CREATE MOCK ORDER
// ========================================

function createOrder(status = "paid") {
  const now = new Date();

  const createdAt = new Date(
    now.getTime() - 120000
  ).toISOString();

  const paidAt = new Date(
    now.getTime() - 60000
  ).toISOString();

  const order = {
    _id: ORDER_ID,

    user: "000000000000000000000001",

    branch: "000000000000000000000021",

    items: [
      {
        name: "Besan Laddu",
        sku: "besan-250",
        weight: "250g",
        qty: 2,
        price: 150,
      },
    ],

    address: {
      text: "Mock Delivery Address",
      pincode: "248001",
    },

    total: 300,

    status,

    createdAt,

    updatedAt: now.toISOString(),

    deliveryEstimate: {
      branchName: "Dehradun Branch",
      distanceKm: 2.5,
      estimatedMinutes: 30,
    },

    statusHistory: [
      {
        status: "pending",
        at: createdAt,
      },
    ],
  };

  // Synthetic test data only

  if (
    [
      "paid",
      "packing",
      "out_for_delivery",
      "delivered",
    ].includes(status)
  ) {
    order.paymentId = "mock_payment_001";

    order.paidAt = paidAt;

    order.statusHistory.push({
      status: "paid",
      at: paidAt,
    });
  }

  return order;
}

// ========================================
// UPDATE MOCK ORDER STATUS
// ========================================

function updateStatus(order, status) {
  const now = new Date().toISOString();

  order.status = status;

  order.updatedAt = now;

  order.statusHistory.push({
    status,
    at: now,
  });
}

// ========================================
// BROWSER TEST HELPER
// ========================================

async function withBrowser(
  callback,
  {
    authenticated = true,
    mobile = false,
    status = "paid",
  } = {}
) {
  const browser = await chromium.launch({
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

    const state = {
      order: createOrder(status),

      authenticated,

      failDetails: false,

      requests: [],
    };

    // ====================================
    // MOCK ALL BACKEND REQUESTS
    // ====================================

    await context.route("**/*", async (route) => {
      const request = route.request();

      const url = new URL(request.url());

      const method = request.method();

      // Allow only local application assets
      // and mocked API responses.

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

      const path = url.pathname.slice(
        "/api/v1".length
      );

      const headers = {
        "Access-Control-Allow-Origin":
          CLIENT_URL.origin,

        "Access-Control-Allow-Credentials":
          "true",

        "Access-Control-Allow-Headers":
          "Content-Type, Authorization",

        "Access-Control-Allow-Methods":
          "GET, POST, OPTIONS",

        "Cache-Control": "no-store",
      };

      // HANDLE CORS PREFLIGHT

      if (method === "OPTIONS") {
        return route.fulfill({
          status: 204,
          headers,
        });
      }

      state.requests.push({
        method,
        path,
      });

      // ==================================
      // MOCK RESPONSE HELPERS
      // ==================================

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

      const failure = (status, message) =>
        respond(status, {
          success: false,
          message,
        });

      // ==================================
      // MOCK AUTHENTICATION
      // ==================================

      if (path === "/auth/refresh") {
        if (!state.authenticated) {
          return failure(
            401,
            "Session expired"
          );
        }

        return success({
          accessToken: "mock-tracking-token",

          user: {
            _id: "000000000000000000000001",

            name: "Test Customer",

            email: "customer@example.invalid",

            role: "customer",

            verified: true,
          },
        });
      }

      // ==================================
      // MOCK CUSTOMER ORDER LIST
      // ==================================

      if (
        path === "/orders" &&
        method === "GET"
      ) {
        if (!state.authenticated) {
          return failure(
            401,
            "Unauthorized"
          );
        }

        return success([state.order]);
      }

      // ==================================
      // MOCK SINGLE ORDER DETAILS
      // ==================================

      if (
        path.startsWith("/orders/") &&
        method === "GET"
      ) {
        if (!state.authenticated) {
          return failure(
            401,
            "Unauthorized"
          );
        }

        if (state.failDetails) {
          return failure(
            503,
            "Unable to load order details"
          );
        }

        const id = path.split("/")[2];

        if (id !== ORDER_ID) {
          return failure(
            404,
            "Order not found"
          );
        }

        return success(state.order);
      }

      // ==================================
      // BLOCK CHECKOUT AND MUTATIONS
      // ==================================

      if (path.startsWith("/orders")) {
        return failure(
          403,
          "Checkout disabled during testing"
        );
      }

      // ==================================
      // MOCK PUBLIC DATA
      // ==================================

      if (
        method === "GET" &&
        ["/categories", "/branches"].includes(path)
      ) {
        return success([]);
      }

      return failure(
        404,
        "Mock endpoint unavailable"
      );
    });

    // ====================================
    // CREATE BROWSER PAGE
    // ====================================

    const page = await context.newPage();

    page.setDefaultTimeout(10000);

    const browserErrors = [];

    page.on("pageerror", (error) => {
      browserErrors.push(error.message);
    });

    // ====================================
    // NAVIGATION HELPER
    // ====================================

    const goto = async (path) => {
      const response = await page.goto(
        new URL(path, CLIENT_URL).href
      );

      assert.ok(
        response?.ok(),
        "Client development server unavailable"
      );
    };

    // EXECUTE TEST

    await callback({
      page,
      state,
      goto,
    });

    // CHECK BROWSER ERRORS

    assert.deepEqual(
      browserErrors,
      [],
      "Unexpected browser JavaScript errors"
    );

  } finally {

    await browser.close();

  }
}

// ========================================
// TEST HELPERS
// ========================================

async function visible(locator) {
  await locator.waitFor({
    state: "visible",
  });
}

// ========================================
// OPEN ORDER DETAILS PAGE
// ========================================

async function openOrder(page, goto) {
  await goto(`/orders/${ORDER_ID}`);

  await visible(
    page.getByRole("heading", {
      name: "Order Details",
      exact: true,
    })
  );
}

// ========================================
// GET ORDER STATUS BADGE
// ========================================

function statusBadge(page) {
  return page.locator(
    ".details-status-header .details-badge"
  );
}

// ========================================
// VERIFY ORDER STATUS
// ========================================

async function expectStatus(page, label) {
  await visible(
    statusBadge(page).filter({
      hasText: label,
    })
  );

  assert.equal(
    (await statusBadge(page).innerText()).trim(),
    label
  );
}

// ========================================
// MANUAL REFRESH
// ========================================

async function refresh(page) {
  await page.getByRole("button", {
    name: "Refresh",
    exact: true,
  }).click();
}

// ========================================
// TEST 1 — ORDER LIST
// ========================================

test(
  "Customer can view and open an order",

  { timeout: 45000 },

  async () => {
    await withBrowser(
      async ({ page, goto }) => {

        await goto("/orders");

        await visible(
          page.getByRole("heading", {
            name: "My Orders",
          })
        );

        await page.getByRole("link", {
          name: /Track Order/i,
        }).click();

        await visible(
          page.getByRole("heading", {
            name: "Order Details",
            exact: true,
          })
        );

        assert.ok(
          page.url().endsWith(
            `/orders/${ORDER_ID}`
          )
        );

      }
    );
  }
);

// ========================================
// TEST 2 — ORDER DETAILS
// ========================================

test(
  "Order details display correct products and total",

  { timeout: 45000 },

  async () => {
    await withBrowser(
      async ({ page, goto }) => {

        await openOrder(page, goto);

        await visible(
          page.getByRole("heading", {
            name: "Besan Laddu",
          })
        );

        await visible(
          page.getByText("Quantity: 2", {
            exact: true,
          })
        );

        await visible(
          page
            .locator(".details-total")
            .getByText("₹300.00", {
              exact: true,
            })
        );

        await expectStatus(
          page,
          "Confirmed"
        );

      }
    );
  }
);

// ========================================
// TEST 3 — DELIVERY ESTIMATE
// ========================================

test(
  "Saved branch, distance and ETA are displayed",

  { timeout: 45000 },

  async () => {
    await withBrowser(
      async ({ page, goto }) => {

        await openOrder(page, goto);

        await visible(
          page
            .getByText("Dehradun Branch", {
              exact: true,
            })
            .first()
        );

        await visible(
          page
            .getByText("2.50 km", {
              exact: true,
            })
            .first()
        );

        await visible(
          page
            .locator(".details-info-row")
            .filter({
              hasText: "Original Delivery Estimate",
            })
            .getByText("30 minutes", {
              exact: true,
            })
        );

      }
    );
  }
);

// ========================================
// TEST 4 — STATUS LIFECYCLE
// ========================================

test(
  "Tracking updates through all delivery stages",

  { timeout: 45000 },

  async () => {
    await withBrowser(
      async ({ page, state, goto }) => {

        await openOrder(page, goto);

        // CONFIRMED

        await expectStatus(
          page,
          "Confirmed"
        );

        // PACKING

        updateStatus(
          state.order,
          "packing"
        );

        await refresh(page);

        await expectStatus(
          page,
          "Packing"
        );

        // OUT FOR DELIVERY

        updateStatus(
          state.order,
          "out_for_delivery"
        );

        await refresh(page);

        await expectStatus(
          page,
          "Out for Delivery"
        );

        // DELIVERED

        updateStatus(
          state.order,
          "delivered"
        );

        await refresh(page);

        await expectStatus(
          page,
          "Delivered"
        );

      }
    );
  }
);

// ========================================
// TEST 5 — AUTO REFRESH
// ========================================

test(
  "Tracking automatically refreshes order status",

  { timeout: 45000 },

  async () => {
    await withBrowser(
      async ({ page, state, goto }) => {

        await openOrder(page, goto);

        await expectStatus(
          page,
          "Confirmed"
        );

        updateStatus(
          state.order,
          "packing"
        );

        // Do not click Refresh.
        // Wait for the 15-second polling interval.

        await statusBadge(page)
          .filter({
            hasText: "Packing",
          })
          .waitFor({
            state: "visible",
            timeout: 25000,
          });

        const requests =
          state.requests.filter(
            (request) =>
              request.method === "GET" &&
              request.path ===
                `/orders/${ORDER_ID}`
          );

        assert.ok(
          requests.length >= 2
        );

      }
    );
  }
);

// ========================================
// TEST 6 — STATUS HISTORY COMPONENT
// ========================================

test(
  "Order status history is visible",

  { timeout: 45000 },

  async () => {
    await withBrowser(
      async ({ page, goto }) => {

        await openOrder(page, goto);

        await visible(
          page
            .locator(".details-sidebar")
            .getByText(
              /order history|status history/i
            )
            .first()
        );

      }
    );
  }
);

// ========================================
// TEST 7 — PENDING ORDER
// ========================================

test(
  "Pending order does not display confirmed status",

  { timeout: 45000 },

  async () => {
    await withBrowser(
      async ({ page, goto }) => {

        await openOrder(page, goto);

        await expectStatus(
          page,
          "Awaiting Payment"
        );

        assert.equal(
          await page.getByText(
            "Recorded Payment Date",
            {
              exact: true,
            }
          ).count(),

          0
        );

      },

      {
        status: "pending",
      }
    );
  }
);

// ========================================
// TEST 8 — LEGACY ORDER
// ========================================

test(
  "Older orders without saved estimates remain usable",

  { timeout: 45000 },

  async () => {
    await withBrowser(
      async ({ page, state, goto }) => {

        delete state.order.deliveryEstimate;

        await openOrder(page, goto);

        await expectStatus(
          page,
          "Confirmed"
        );

        assert.equal(
          await page.getByText(
            "Original Delivery Estimate",
            {
              exact: true,
            }
          ).count(),

          0
        );

      }
    );
  }
);

// ========================================
// TEST 9 — INVALID ORDER ID
// ========================================

test(
  "Invalid order ID is rejected",

  { timeout: 45000 },

  async () => {
    await withBrowser(
      async ({ page, goto }) => {

        await goto("/orders/invalid-id");

        await visible(
          page.getByRole("heading", {
            name: "Invalid Order ID",
          })
        );

      }
    );
  }
);

// ========================================
// TEST 10 — UNKNOWN ORDER
// ========================================

test(
  "Unavailable order displays an error",

  { timeout: 45000 },

  async () => {
    await withBrowser(
      async ({ page, goto }) => {

        await goto(`/orders/${OTHER_ID}`);

        await visible(
          page.getByRole("heading", {
            name: "Order Unavailable",
          })
        );

      }
    );
  }
);

// ========================================
// TEST 11 — GUEST ACCESS
// ========================================

test(
  "Guest must sign in to access order details",

  { timeout: 45000 },

  async () => {
    await withBrowser(
      async ({ page, goto }) => {

        await goto(`/orders/${ORDER_ID}`);

        await visible(
          page.getByRole("heading", {
            name: "Please sign in",
          })
        );

        assert.equal(
          await page.getByRole("heading", {
            name: "Order Details",
            exact: true,
          }).count(),

          0
        );

      },

      {
        authenticated: false,
      }
    );
  }
);

// ========================================
// TEST 12 — ERROR RECOVERY
// ========================================

test(
  "Order details recover after a temporary API error",

  { timeout: 45000 },

  async () => {
    await withBrowser(
      async ({ page, state, goto }) => {

        state.failDetails = true;

        await goto(`/orders/${ORDER_ID}`);

        await visible(
          page.getByRole("heading", {
            name: "Order Unavailable",
          })
        );

        // RESTORE MOCK API

        state.failDetails = false;

        await page.getByRole("button", {
          name: "Try Again",
        }).click();

        await visible(
          page.getByRole("heading", {
            name: "Order Details",
            exact: true,
          })
        );

      }
    );
  }
);

// ========================================
// TEST 13 — CANCELLED ORDER
// ========================================

test(
  "Cancelled order displays cancelled status",

  { timeout: 45000 },

  async () => {
    await withBrowser(
      async ({ page, goto }) => {

        await openOrder(page, goto);

        await expectStatus(
          page,
          "Cancelled"
        );

      },

      {
        status: "cancelled",
      }
    );
  }
);

// ========================================
// TEST 14 — MOBILE RESPONSIVENESS
// UPDATED — STRICT MODE FIX
// ========================================

test(
  "Order details fit a mobile screen",

  { timeout: 45000 },

  async () => {
    await withBrowser(
      async ({ page, goto }) => {

        await openOrder(page, goto);

        // CHECK HORIZONTAL OVERFLOW

        const hasOverflow =
          await page.evaluate(() => {
            return (
              document.documentElement
                .scrollWidth >
              window.innerWidth + 2
            );
          });

        assert.equal(
          hasOverflow,
          false,
          "Horizontal mobile overflow detected"
        );

        // CHECK ORDER STATUS HEADING
        // exact: true prevents matching
        // Order Status History.

        await visible(
          page.getByRole("heading", {
            name: "Order Status",
            exact: true,
          })
        );

        // CHECK ORDER STATUS HISTORY

        await visible(
          page.getByRole("heading", {
            name: "Order Status History",
            exact: true,
          })
        );

      },

      {
        mobile: true,
      }
    );
  }
);

// ========================================
// END OF ORDER TRACKING INTEGRATION TESTS
// ========================================
