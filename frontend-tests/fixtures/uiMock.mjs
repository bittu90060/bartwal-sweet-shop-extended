import assert from "node:assert/strict";

import { chromium } from "playwright";

// ========================================
// MOCK IDS
// ========================================

export const IDS = {
  laddu: "000000000000000000000011",

  barfi: "000000000000000000000012",

  branch: "000000000000000000000021",

  product: "000000000000000000000031",

  secondProduct: "000000000000000000000032",

  inventory: "000000000000000000000041",

  order: "000000000000000000000051",
};

// ========================================
// MOCK DATABASE
// ========================================

function createDatabase() {
  const categories = [
    {
      _id: IDS.laddu,
      name: "Laddu",
      slug: "laddu",
      position: 0,
    },

    {
      _id: IDS.barfi,
      name: "Barfi",
      slug: "barfi",
      position: 1,
    },
  ];

  const branches = [
    {
      _id: IDS.branch,

      name: "Dehradun",

      active: true,

      deliveryRadiusKm: 5,

      deliveryPincodes: ["248001"],

      location: {
        type: "Point",

        coordinates: [
          78.0322,
          30.3165,
        ],
      },
    },
  ];

  const product = {
    _id: IDS.product,

    name: "Besan Laddu",

    slug: "besan-laddu",

    category: IDS.laddu,

    origin: "Rajasthan",

    shelfLife: "7 days",

    ingredients: [
      "Besan",
      "Ghee",
      "Sugar",
    ],

    allergens: ["Milk"],

    veg: true,

    sugarFree: false,

    image: "",

    variants: [
      {
        sku: "besan-250",

        weight: "250g",

        price: 150,
      },

      {
        sku: "besan-500",

        weight: "500g",

        price: 300,
      },
    ],
  };

  const products = [
    product,

    {
      ...product,

      _id: IDS.secondProduct,

      name: "Kaju Barfi",

      slug: "kaju-barfi",

      category: IDS.barfi,

      origin: "Uttarakhand",

      ingredients: [
        "Cashew",
        "Sugar",
      ],

      allergens: [
        "Tree nuts",
      ],

      variants: [
        {
          sku: "kaju-250",

          weight: "250g",

          price: 350,
        },
      ],
    },

    // Extra products for pagination.

    ...Array.from(
      { length: 13 },

      (_, index) => ({
        ...product,

        _id: String(
          1000 + index
        ).padStart(24, "0"),

        name:
          `Sample Sweet ${String(index + 1).padStart(2, "0")}`,

        slug:
          `sample-sweet-${index + 1}`,

        variants: [
          {
            sku: `sample-${index + 1}`,

            weight: "250g",

            price: 200 + index,
          },
        ],
      })
    ),
  ];

  const inventory = [
    {
      _id: IDS.inventory,

      branch: IDS.branch,

      product: IDS.product,

      sku: "besan-250",

      stock: 8,
    },
  ];

  const orders = [
    {
      _id: IDS.order,

      branch: IDS.branch,

      branchName: "Dehradun",

      status: "paid",

      total: 150,

      paymentId: "mock_payment",

      paidAt: "2026-12-26T09:00:00.000Z",

      createdAt: "2026-12-26T09:00:00.000Z",

      address: {
        text: "Mock testing address",

        pincode: "248001",
      },

      items: [
        {
          product: IDS.product,

          sku: "besan-250",

          qty: 1,

          price: 150,
        },
      ],
    },
  ];

  return {
    categories,

    branches,

    products,

    inventory,

    orders,

    pages: [],
  };
}

// ========================================
// MOCK RESPONSE HELPERS
// ========================================

function ok(data) {
  return {
    status: 200,

    body: {
      success: true,

      data,
    },
  };
}

function fail(status, message) {
  return {
    status,

    body: {
      success: false,

      message,
    },
  };
}

function delay(ms) {
  return new Promise(
    (resolve) =>
      setTimeout(resolve, ms)
  );
}

// ========================================
// CREATE ISOLATED MOCK
// ========================================

function createMock(initialRole) {
  const db = createDatabase();

  const requests = [];

  const failures = new Map();

  const delays = new Map();

  let role = initialRole;

  let nextId = 9000;

  function user() {
    return {
      _id: "000000000000000000000099",

      name: "Mock Staff",

      email: "mock@example.invalid",

      role,

      branch:
        role === "branch_manager"

          ? IDS.branch

          : undefined,

      verified: true,
    };
  }

  function failNext(path, status = 500) {
    failures.set(path, status);
  }

  function delayNext(path, milliseconds) {
    delays.set(path, milliseconds);
  }

  // ======================================
  // REQUEST HANDLER
  // ======================================

  async function handle(
    method,
    path,
    body,
    query
  ) {
    requests.push({
      method,

      path,

      body,

      query: Object.fromEntries(query),
    });

    if (delays.has(path)) {
      const milliseconds = delays.get(path);

      delays.delete(path);

      await delay(milliseconds);
    }

    if (failures.has(path)) {
      const status = failures.get(path);

      failures.delete(path);

      return fail(
        status,

        "Temporary mock API error."
      );
    }

    // AUTH RESTORE

    if (path === "/auth/refresh") {
      if (!role) {
        return fail(
          401,

          "No active session"
        );
      }

      return ok({
        accessToken: "mock-access-token",

        user: user(),
      });
    }

    // LOGOUT

    if (path === "/auth/logout") {
      role = null;

      return ok(null);
    }

    // PUBLIC CATEGORIES

    if (
      method === "GET" &&
      path === "/categories"
    ) {
      return ok(db.categories);
    }

    if (
      method === "GET" &&
      path === "/branches"
    ) {
      return ok(db.branches);
    }

    // PRODUCT SEARCH AND FILTERS

    if (
      method === "GET" &&
      path === "/products"
    ) {
      const search =
        (query.get("search") || "")
          .toLowerCase();

      const category =
        query.get("category");

      const origin =
        (query.get("origin") || "")
          .toLowerCase();

      const max =
        query.get("max");

      const sugarFree =
        query.get("sugarFree");

      const filtered = db.products.filter(
        (product) =>
          product.name
            .toLowerCase()
            .includes(search) &&

          (
            !category ||
            product.category === category
          ) &&

          (
            !origin ||
            product.origin
              .toLowerCase()
              .includes(origin)
          ) &&

          (
            max === null ||
            product.variants.some(
              (variant) =>
                variant.price <= Number(max)
            )
          ) &&

          (
            sugarFree !== "true" ||
            product.sugarFree
          )
      );

      const page = Math.max(
        1,

        Number(query.get("page")) || 1
      );

      return ok({
        items: filtered.slice(
          (page - 1) * 12,

          page * 12
        ),

        total: filtered.length,
      });
    }

    // SINGLE PRODUCT

    if (
      method === "GET" &&
      path.startsWith("/products/")
    ) {
      const slug = path.split("/")[2];

      const product = db.products.find(
        (item) => item.slug === slug
      );

      return product

        ? ok(product)

        : fail(
            404,
            "Product not found"
          );
    }

    // CUSTOMER ORDER READS

    if (
      method === "GET" &&
      path === "/orders"
    ) {
      return role

        ? ok(db.orders)

        : fail(401, "Unauthorized");
    }

    // BLOCK ALL REAL CHECKOUT OPERATIONS

    if (
      path === "/quote" ||
      path.startsWith("/orders")
    ) {
      return fail(
        403,

        "Checkout is not part of this UI test suite."
      );
    }

    // ====================================
    // ADMIN ROUTES
    // ====================================

    if (path.startsWith("/admin/")) {
      if (
        ![
          "admin",
          "branch_manager",
        ].includes(role)
      ) {
        return fail(
          403,

          "Forbidden"
        );
      }

      const [
        ,
        ,
        resource,
        id,
      ] = path.split("/");

      // ADMIN OVERVIEW

      if (
        resource === "dashboard" &&
        method === "GET"
      ) {
        return ok({
          summary: {
            revenue: 150,

            totalOrders: 1,

            totalCustomers: 1,

            totalProducts:
              db.products.length,

            pendingOrders: 0,

            deliveredOrders: 0,

            lowStock: 1,

            outOfStock: 0,
          },

          salesChart: [
            {
              date: "2026-12-26",

              revenue: 150,
            },
          ],

          branchPerformance: [
            {
              _id: IDS.branch,

              name: "Dehradun",

              revenue: 150,

              orders: 1,
            },
          ],

          recentOrders: db.orders,
        });
      }

      // RESTRICT MANAGER MOCK PERMISSIONS

      if (
        role === "branch_manager" &&

        ![
          "inventory",
          "orders",
        ].includes(resource)
      ) {
        return fail(
          403,

          "Forbidden"
        );
      }

      const records = db[resource];

      if (!Array.isArray(records)) {
        return fail(
          404,

          "Resource not mocked"
        );
      }

      // GET RECORDS

      if (method === "GET") {
        return ok(records);
      }

      // CREATE RECORD

      if (
        method === "POST" &&
        role === "admin"
      ) {
        const record = {
          ...body,

          _id:
            String(nextId++)
              .padStart(24, "0"),
        };

        records.push(record);

        return ok(record);
      }

      const index = records.findIndex(
        (record) => record._id === id
      );

      if (index < 0) {
        return fail(
          404,

          "Record not found"
        );
      }

      // UPDATE RECORD

      if (
        method === "PUT" &&
        role === "admin"
      ) {
        records[index] = {
          ...records[index],

          ...body,
        };

        return ok(records[index]);
      }

      // MOCK ORDER STATUS UPDATE

      if (
        method === "PATCH" &&
        resource === "orders"
      ) {
        records[index] = {
          ...records[index],

          status: body.status,
        };

        return ok(records[index]);
      }

      // DELETE MOCK RECORD

      if (
        method === "DELETE" &&
        role === "admin"
      ) {
        records.splice(index, 1);

        return ok({
          message: "Record deleted",
        });
      }
    }

    return fail(
      404,

      `Unmocked API request: ${path}`
    );
  }

  return {
    db,

    requests,

    failNext,

    delayNext,

    handle,
  };
}

// ========================================
// LOCAL PLAYWRIGHT TEST ENVIRONMENT
// ========================================

export async function withUI(
  app,
  role,
  callback,
  options = {}
) {
  const defaultURL =
    app === "admin"

      ? "http://localhost:5174"

      : "http://localhost:5173";

  const target = new URL(
    process.env[
      app === "admin"

        ? "TEST_ADMIN_URL"

        : "TEST_CLIENT_URL"
    ] || defaultURL
  );

  assert.ok(
    [
      "localhost",
      "127.0.0.1",
      "[::1]",
    ].includes(target.hostname),

    "Only local frontend applications are permitted."
  );

  assert.ok(
    ["http:", "https:"].includes(
      target.protocol
    )
  );

  const browser = await chromium.launch({
    ...(process.env.TEST_CHROMIUM_PATH ? { executablePath: process.env.TEST_CHROMIUM_PATH } : {}),
    headless: true,
  });

  try {
    const context =
      await browser.newContext({

        serviceWorkers: "block",

        acceptDownloads: true,

        viewport: options.viewport || {
          width: 1366,

          height: 900,
        },
      });

    const fake = createMock(role);

    // ====================================
    // INTERCEPT ALL HTTP REQUESTS
    // ====================================

    await context.route(
      "**/*",

      async (route) => {
        const request = route.request();

        const url = new URL(request.url());

        const method = request.method();

        const prefix = "/api/v1";

        // Mock API requests.

        if (
          url.pathname.startsWith(
            prefix + "/"
          )
        ) {
          const headers = {
            "Access-Control-Allow-Origin":
              target.origin,

            "Access-Control-Allow-Credentials":
              "true",

            "Access-Control-Allow-Headers":
              "Content-Type, Authorization",

            "Access-Control-Allow-Methods":
              "GET, POST, PUT, PATCH, DELETE, OPTIONS",
          };

          if (method === "OPTIONS") {
            return route.fulfill({
              status: 204,

              headers,
            });
          }

          let body = {};

          try {
            body =
              request.postDataJSON() || {};
          } catch {
            body = {};
          }

          const response = await fake.handle(
            method,

            url.pathname.slice(
              prefix.length
            ),

            body,

            url.searchParams
          );

          return route.fulfill({
            status: response.status,

            headers,

            contentType: "application/json",

            body:
              JSON.stringify(response.body),
          });
        }

        // Allow only local frontend assets.

        if (
          url.origin === target.origin &&

          ["GET", "HEAD"].includes(method) &&

          !url.pathname.startsWith("/api/")
        ) {
          return route.continue();
        }

        // Block external services and real writes.

        return route.abort();
      }
    );

    const page = await context.newPage();

    page.setDefaultTimeout(10000);

    const errors = [];

    page.on(
      "pageerror",

      (error) => {
        errors.push(error.message);
      }
    );

    async function goto(path = "/") {
      const response = await page.goto(
        new URL(path, target).href,

        {
          waitUntil: "domcontentloaded",
        }
      );

      assert.ok(
        response?.ok(),

        `Frontend unavailable: ${target.origin}`
      );
    }

    await callback({
      page,

      fake,

      goto,

      context,
    });

    assert.deepEqual(
      errors,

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

export async function visible(locator) {
  await locator.waitFor({
    state: "visible",
  });
}

export async function hidden(locator) {
  await locator.waitFor({
    state: "hidden",
  });
}

export async function noOverflow(page) {
  const dimensions = await page.evaluate(
    () => ({
      documentWidth:
        document.documentElement.scrollWidth,

      viewportWidth:
        window.innerWidth,
    })
  );

  assert.ok(
    dimensions.documentWidth <=
      dimensions.viewportWidth + 2,

    `Horizontal overflow: ${JSON.stringify(dimensions)}`
  );
}