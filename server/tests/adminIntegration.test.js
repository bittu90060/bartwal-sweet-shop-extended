import test from "node:test";
import assert from "node:assert/strict";

// ========================================
// TEST CONFIGURATION
// ========================================

const enabled =
  process.env.RUN_ADMIN_TESTS === "1";

const BASE_URL =
  "http://localhost:5000/api/v1";

// ========================================
// API REQUEST HELPER
// ========================================

async function request(
  method,
  endpoint,
  body,
  token,
  cookie
) {
  const headers = {
    Accept: "application/json",
  };

  if (body !== undefined) {
    headers["Content-Type"] =
      "application/json";
  }

  if (token) {
    headers.Authorization =
      `Bearer ${token}`;
  }

  if (cookie) {
    headers.Cookie = cookie;
  }

  const response = await fetch(
    BASE_URL + endpoint,
    {
      method,
      headers,

      body:
        body === undefined
          ? undefined
          : JSON.stringify(body),

      redirect: "error",

      signal: AbortSignal.timeout(15000),
    }
  );

  const json = await response.json();

  return {
    status: response.status,
    json,
    cookie: response.headers
      .get("set-cookie")
      ?.split(";")[0],
  };
}

// ========================================
// LOGIN HELPER
// ========================================

async function login(t, email, password, role) {
  assert.ok(
    email && password,
    `Missing ${role} test credentials`
  );

  const result = await request(
    "POST",
    "/auth/login",
    {
      email,
      password,
      staff: role === "admin",
    }
  );

  // Remove only the session created
  // by this test after completion.

  if (result.status === 200 && result.cookie) {
    t.after(async () => {
      const logout = await request(
        "POST",
        "/auth/logout",
        {},
        undefined,
        result.cookie
      );

      assert.equal(logout.status, 200);
    });
  }

  assert.equal(
    result.status,
    200,
    `${role} login failed`
  );

  assert.equal(result.json.success, true);

  const data = result.json.data;

  assert.ok(
    data?.accessToken,
    "Access token missing"
  );

  assert.equal(
    data.user?.role,
    role,
    "Incorrect user role"
  );

  return data.accessToken;
}

// ========================================
// ADMIN INTEGRATION TESTS
// ========================================

test(
  "Admin and customer integration",
  {
    skip: !enabled,
  },

  async (t) => {
    // ====================================
    // LOGIN ADMIN
    // ====================================

    const adminToken = await login(
      t,
      process.env.TEST_ADMIN_EMAIL,
      process.env.TEST_ADMIN_PASSWORD,
      "admin"
    );

    // ====================================
    // LOGIN CUSTOMER
    // ====================================

    const customerToken = await login(
      t,
      process.env.TEST_CUSTOMER_EMAIL,
      process.env.TEST_CUSTOMER_PASSWORD,
      "customer"
    );

    // ====================================
    // ADMIN RESOURCE ACCESS
    // ====================================

    const resources = [
      "categories",
      "branches",
      "products",
      "inventory",
      "pages",
      "orders",
      "users",
    ];

    for (const resource of resources) {
      await t.test(
        `Admin can access ${resource}`,

        async () => {
          const result = await request(
            "GET",
            `/admin/${resource}`,
            undefined,
            adminToken
          );

          assert.equal(result.status, 200);

          assert.equal(
            result.json.success,
            true
          );

          assert.ok(
            Array.isArray(result.json.data),
            `${resource} must return an array`
          );
        }
      );
    }

    // ====================================
    // DASHBOARD STATISTICS
    // ====================================

    await t.test(
      "Admin dashboard returns global statistics",

      async () => {
        const result = await request(
          "GET",
          "/admin/dashboard",
          undefined,
          adminToken
        );

        assert.equal(result.status, 200);

        assert.equal(
          result.json.success,
          true
        );

        const data = result.json.data;

        assert.equal(data.scope, "all");

        assert.ok(data.summary);

        const fields = [
          "revenue",
          "totalOrders",
          "paidOrders",
          "pendingOrders",
          "deliveredOrders",
          "totalCustomers",
          "totalProducts",
          "totalBranches",
          "inventoryRecords",
          "totalStock",
          "lowStock",
          "outOfStock",
        ];

        for (const field of fields) {
          assert.ok(
            Number.isFinite(data.summary[field]),
            `Invalid dashboard field: ${field}`
          );

          assert.ok(
            data.summary[field] >= 0,
            `Negative dashboard field: ${field}`
          );
        }

        assert.ok(Array.isArray(data.salesChart));

        assert.equal(data.salesChart.length, 7);

        assert.ok(
          Array.isArray(data.branchPerformance)
        );

        assert.ok(
          Array.isArray(data.recentOrders)
        );
      }
    );

    // ====================================
    // CUSTOMER ORDER ACCESS
    // ====================================

    await t.test(
      "Customer can access own orders",

      async () => {
        const result = await request(
          "GET",
          "/orders",
          undefined,
          customerToken
        );

        assert.equal(result.status, 200);

        assert.equal(
          result.json.success,
          true
        );

        assert.ok(
          Array.isArray(result.json.data)
        );
      }
    );

    // ====================================
    // CUSTOMER ACCESS RESTRICTIONS
    // ====================================

    const restrictedResources = [
      "dashboard",
      ...resources,
    ];

    for (const resource of restrictedResources) {
      await t.test(
        `Customer cannot access admin ${resource}`,

        async () => {
          const result = await request(
            "GET",
            `/admin/${resource}`,
            undefined,
            customerToken
          );

          assert.equal(result.status, 403);

          assert.equal(
            result.json.success,
            false
          );
        }
      );
    }

    // ====================================
    // CUSTOMER IMAGE UPLOAD RESTRICTION
    // ====================================

    await t.test(
      "Customer cannot upload admin images",

      async () => {
        const result = await request(
          "POST",
          "/admin/upload-image",
          {},
          customerToken
        );

        assert.equal(result.status, 403);
      }
    );
  }
);