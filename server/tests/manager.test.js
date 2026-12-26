import test from "node:test";
import assert from "node:assert/strict";

// ========================================
// TEST CONFIGURATION
// ========================================

const enabled =
  process.env.RUN_MANAGER_TESTS === "1";

const BASE_URL =
  "http://localhost:5000/api/v1";

// ========================================
// API REQUEST HELPER
// ========================================

async function request(
  method,
  endpoint,
  token,
  body,
  cookie
) {
  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };

  // Access token

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  // Session cookie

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

  return {
    status: response.status,

    json: await response.json(),

    cookie: response.headers
      .get("set-cookie")
      ?.split(";")[0],
  };
}

// ========================================
// OBJECT ID HELPER
// ========================================

function getId(value) {
  return String(
    value?._id ?? value ?? ""
  );
}

// ========================================
// VERIFY TEST ENVIRONMENT
// ========================================

async function verifyTestServer() {
  assert.equal(
    process.env.NODE_ENV,
    "test",
    "NODE_ENV must be test"
  );

  const result = await request(
    "GET",
    "/health"
  );

  assert.equal(
    result.status,
    200,
    "Test backend is unavailable"
  );

  assert.equal(
    result.json.success,
    true
  );

  assert.equal(
    result.json.data?.environment,
    "test",
    "Refusing to run against a non-test server"
  );

  assert.equal(
    result.json.data?.database,
    "connected",
    "Test database is not connected"
  );

  console.log("Test server verified");
}

// ========================================
// BRANCH MANAGER INTEGRATION TESTS
// ========================================

test(
  "Branch manager access control",
  {
    skip: !enabled,
  },

  async (t) => {
    // ====================================
    // VERIFY TEST SERVER
    // ====================================

    await verifyTestServer();

    // ====================================
    // TEST CREDENTIALS
    // ====================================

    const email =
      process.env.TEST_MANAGER_EMAIL;

    const password =
      process.env.TEST_MANAGER_PASSWORD;

    assert.ok(
      email && password,
      "Manager test credentials are required"
    );

    // ====================================
    // MANAGER LOGIN
    // ====================================

    const login = await request(
      "POST",
      "/auth/login",
      null,
      {
        email,
        password,
        staff: true,
      }
    );

    // ====================================
    // AUTOMATIC SESSION CLEANUP
    // ====================================

    if (login.status === 200 && login.cookie) {
      t.after(async () => {
        const logout = await request(
          "POST",
          "/auth/logout",
          null,
          {},
          login.cookie
        );

        assert.equal(
          logout.status,
          200,
          "Manager logout failed"
        );

        assert.equal(
          logout.json.success,
          true
        );

        console.log(
          "Manager session cleaned up"
        );
      });
    }

    // ====================================
    // VALIDATE LOGIN RESPONSE
    // ====================================

    assert.equal(
      login.status,
      200,
      "Manager login failed"
    );

    assert.equal(
      login.json.success,
      true
    );

    const data = login.json.data;

    assert.ok(
      data,
      "Login response data missing"
    );

    assert.equal(
      data.user?.role,
      "branch_manager",
      "Incorrect manager role"
    );

    assert.ok(
      login.cookie,
      "Manager session cookie missing"
    );

    const token = data.accessToken;

    const branch = getId(
      data.user.branch
    );

    assert.ok(
      token,
      "Manager access token missing"
    );

    assert.ok(
      branch,
      "Manager branch missing"
    );

    console.log("Manager login successful");

    // ====================================
    // INVENTORY ACCESS
    // ====================================

    await t.test(
      "Manager can view own branch inventory",

      async () => {
        const result = await request(
          "GET",
          "/admin/inventory",
          token
        );

        assert.equal(
          result.status,
          200
        );

        assert.equal(
          result.json.success,
          true
        );

        const rows = result.json.data;

        assert.ok(
          Array.isArray(rows)
        );

        assert.ok(
          rows.length > 0,
          "Add test inventory to the assigned branch"
        );

        for (const item of rows) {
          assert.equal(
            getId(item.branch),
            branch,
            "Inventory belongs to another branch"
          );
        }
      }
    );

    // ====================================
    // ORDER ACCESS
    // ====================================

    await t.test(
      "Manager can view own branch orders",

      async (subtest) => {
        const result = await request(
          "GET",
          "/admin/orders",
          token
        );

        assert.equal(
          result.status,
          200
        );

        assert.equal(
          result.json.success,
          true
        );

        const orders = result.json.data;

        assert.ok(
          Array.isArray(orders)
        );

        if (!orders.length) {
          return subtest.skip(
            "No test orders in assigned branch"
          );
        }

        for (const order of orders) {
          assert.equal(
            getId(order.branch),
            branch,
            "Order belongs to another branch"
          );
        }
      }
    );

    // ====================================
    // FORBIDDEN ADMIN RESOURCES
    // ====================================

    const blocked = [
      "categories",
      "branches",
      "products",
      "pages",
      "users",
    ];

    for (const resource of blocked) {
      await t.test(
        `Manager cannot access ${resource}`,

        async () => {
          const result = await request(
            "GET",
            "/admin/" + resource,
            token
          );

          assert.equal(
            result.status,
            403
          );

          assert.equal(
            result.json.success,
            false
          );
        }
      );
    }

    // ====================================
    // BRANCH DASHBOARD STATISTICS
    // ====================================

    await t.test(
      "Dashboard statistics are limited to assigned branch",

      async () => {
        const result = await request(
          "GET",
          "/admin/dashboard",
          token
        );

        assert.equal(
          result.status,
          200
        );

        assert.equal(
          result.json.success,
          true
        );

        const stats = result.json.data;

        assert.ok(
          stats,
          "Dashboard statistics missing"
        );

        assert.equal(
          stats.scope,
          "branch"
        );

        assert.equal(
          getId(stats.branch),
          branch
        );

        assert.ok(
          Array.isArray(
            stats.branchPerformance
          )
        );

        assert.ok(
          stats.branchPerformance.length <= 1
        );

        for (const item of stats.branchPerformance) {
          assert.equal(
            getId(item._id),
            branch
          );
        }

        assert.ok(
          Array.isArray(stats.recentOrders)
        );

        for (const order of stats.recentOrders) {
          assert.equal(
            getId(order.branch),
            branch
          );
        }

        assert.ok(
          Array.isArray(stats.salesChart)
        );

        assert.equal(
          stats.salesChart.length,
          7
        );
      }
    );

    // ====================================
    // ROLE ASSIGNMENT RESTRICTION
    // ====================================

    await t.test(
      "Manager cannot assign user roles",

      async () => {
        const result = await request(
          "PATCH",
          "/admin/users/invalid-id/role",
          token,
          {}
        );

        assert.equal(
          result.status,
          403
        );

        assert.equal(
          result.json.success,
          false
        );
      }
    );

    // ====================================
    // INVENTORY UPDATE RESTRICTION
    // ====================================

    await t.test(
      "Manager cannot edit inventory",

      async () => {
        const result = await request(
          "PUT",
          "/admin/inventory/invalid-id",
          token,
          {}
        );

        assert.equal(
          result.status,
          403
        );

        assert.equal(
          result.json.success,
          false
        );
      }
    );

    // ====================================
    // UNAUTHENTICATED ACCESS
    // ====================================

    await t.test(
      "Unauthenticated role assignment is rejected",

      async () => {
        const result = await request(
          "PATCH",
          "/admin/users/invalid-id/role",
          null,
          {}
        );

        assert.equal(
          result.status,
          401
        );

        assert.equal(
          result.json.success,
          false
        );
      }
    );
  }
);
