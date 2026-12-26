import test from "node:test";
import assert from "node:assert/strict";

const enabled =
  process.env.RUN_MANAGER_TESTS === "1";

const BASE_URL =
  "http://localhost:5000/api/v1";

async function request(
  method,
  endpoint,
  token,
  body
) {
  const headers = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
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
  };
}

function getId(value) {
  return String(value?._id ?? value ?? "");
}

test(
  "Branch manager access control",
  {
    skip: !enabled,
  },

  async (t) => {
    const email =
      process.env.TEST_MANAGER_EMAIL;

    const password =
      process.env.TEST_MANAGER_PASSWORD;

    assert.ok(
      email && password,
      "Manager test credentials are required"
    );

    // LOGIN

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

    assert.equal(
      login.status,
      200,
      "Manager login failed"
    );

    const data = login.json.data;

    assert.equal(
      data.user.role,
      "branch_manager"
    );

    const token = data.accessToken;

    const branch = getId(
      data.user.branch
    );

    assert.ok(token);
    assert.ok(branch, "Manager branch missing");

    // INVENTORY

    await t.test(
      "Manager can view own branch inventory",

      async () => {
        const result = await request(
          "GET",
          "/admin/inventory",
          token
        );

        assert.equal(result.status, 200);

        const rows = result.json.data;

        assert.ok(Array.isArray(rows));

        assert.ok(
          rows.length > 0,
          "Add test inventory to the assigned branch"
        );

        for (const item of rows) {
          assert.equal(
            getId(item.branch),
            branch
          );
        }
      }
    );

    // ORDERS

    await t.test(
      "Manager can view own branch orders",

      async (subtest) => {
        const result = await request(
          "GET",
          "/admin/orders",
          token
        );

        assert.equal(result.status, 200);

        const orders = result.json.data;

        assert.ok(Array.isArray(orders));

        if (!orders.length) {
          return subtest.skip(
            "No test orders in assigned branch"
          );
        }

        for (const order of orders) {
          assert.equal(
            getId(order.branch),
            branch
          );
        }
      }
    );

    // FORBIDDEN RESOURCES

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
        }
      );
    }

    await t.test(
  "Dashboard statistics are limited to assigned branch",

  async () => {
    const result = await request(
      "GET",
      "/admin/dashboard",
      token
    );

    assert.equal(result.status, 200);

    const stats = result.json.data;

    assert.equal(stats.scope, "branch");

    assert.equal(
      getId(stats.branch),
      branch
    );

    assert.ok(
      stats.branchPerformance.length <= 1
    );

    for (const item of stats.branchPerformance) {
      assert.equal(getId(item._id), branch);
    }

    for (const order of stats.recentOrders) {
      assert.equal(getId(order.branch), branch);
    }

    assert.equal(stats.salesChart.length, 7);
  }
);

    // ROLE ASSIGNMENT RESTRICTION

    await t.test(
      "Manager cannot assign user roles",

      async () => {
        const result = await request(
          "PATCH",
          "/admin/users/invalid-id/role",
          token,
          {}
        );

        assert.equal(result.status, 403);
      }
    );

    // INVENTORY UPDATE RESTRICTION

    await t.test(
      "Manager cannot edit inventory",

      async () => {
        const result = await request(
          "PUT",
          "/admin/inventory/invalid-id",
          token,
          {}
        );

        assert.equal(result.status, 403);
      }
    );

    // UNAUTHENTICATED ACCESS

    await t.test(
      "Unauthenticated role assignment is rejected",

      async () => {
        const result = await request(
          "PATCH",
          "/admin/users/invalid-id/role",
          null,
          {}
        );

        assert.equal(result.status, 401);
      }
    );
  }
);