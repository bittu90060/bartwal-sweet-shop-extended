import test from "node:test";
import assert from "node:assert/strict";

// Enable explicitly. No credentials are needed for the default test suite.
const enabled = process.env.RUN_API_TESTS === "1";
const base = new URL(process.env.TEST_API_URL || "http://localhost:5000/api/v1/");
if (!["localhost", "127.0.0.1", "[::1]"].includes(base.hostname)) {
  throw new Error("Use a local development API endpoint for these tests.");
}
if (!base.pathname.endsWith("/")) base.pathname += "/";
const id = "000000000000000000000001";
const invalidId = "not-a-valid-object-id";
const resources = ["categories", "branches", "products", "inventory", "pages"];

async function request(method, endpoint, body, token) {
  const url = new URL(endpoint.replace(/^\//, ""), base);
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = "Bearer " + token;
  let response;
  try {
    response = await fetch(url, {
      method, headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
  } catch (error) {
    throw new Error(method + " " + endpoint + ": API unavailable (" + error.name + "). Start the backend.");
  }
  let json;
  try { json = await response.json(); }
  catch { assert.fail(method + " " + endpoint + ": expected JSON response"); }
  return { status: response.status, json };
}

function check(method, endpoint, status, body, validate) {
  test(method + " " + endpoint + " => " + status, { skip: !enabled }, async () => {
    const result = await request(method, endpoint, body);
    assert.equal(result.status, status);
    assert.equal(result.json.success, status < 400);
    if (validate) validate(result.json.data);
  });
}

// Public routes and read-only database checks.
check("GET", "/health", 200, undefined);
check("GET", "/categories", 200, undefined, data => assert.ok(Array.isArray(data)));
check("GET", "/branches", 200, undefined, data => assert.ok(Array.isArray(data)));
check("GET", "/products", 200, undefined, data => {
  assert.ok(Array.isArray(data.items));
  assert.ok(Number.isInteger(data.total));
});
check("GET", "/products?max=-1", 400);
check("GET", "/pages/privacy", 200);
check("GET", "/products/" + id + "/reviews", 200, undefined, data => assert.ok(Array.isArray(data)));

test("GET product details from a real catalog item", { skip: !enabled }, async t => {
  const list = await request("GET", "/products");
  assert.equal(list.status, 200);
  const product = list.json.data?.items?.find(p => p.slug);
  if (!product) return t.skip("Catalog has no product with a slug");
  const result = await request("GET", "/products/" + encodeURIComponent(product.slug));
  assert.equal(result.status, 200);
  assert.equal(result.json.data.slug, product.slug);
});

// Invalid authentication requests: no real email, OTP, or account creation.
for (const endpoint of ["register", "resend", "verify", "login", "forgot", "reset"]) {
  check("POST", "/auth/" + endpoint, 400, {});
}
check("POST", "/auth/refresh", 401, {});
check("POST", "/auth/logout", 200, {});
check("POST", "/auth/logout-all", 401, {});

// Protected routes: no authorization token, so handlers must reject the request.
check("POST", "/quote", 401, {});
check("POST", "/orders", 401, {});
check("POST", "/orders/" + id + "/verify", 401, {});
check("GET", "/orders", 401);
check("POST", "/products/" + id + "/reviews", 401, {});
for (const resource of resources) {
  check("GET", "/admin/" + resource, 401);
  check("POST", "/admin/" + resource, 401, { _id: invalidId });
  check("PUT", "/admin/" + resource + "/" + invalidId, 401, {});
  check("DELETE", "/admin/" + resource + "/" + invalidId, 401);
}
check("GET", "/admin/orders", 401);
check("PATCH", "/admin/orders/" + invalidId, 401, {});
check("GET", "/admin/users", 401);
check("GET", "/admin/dashboard", 401);
check("POST", "/admin/upload-image", 401, {});

// Optional, read-only integration tests using existing test-session tokens.
// Do not put tokens into source code or paste them into chat.
const adminToken = process.env.TEST_ADMIN_TOKEN;
const customerToken = process.env.TEST_CUSTOMER_TOKEN;

for (const resource of [...resources, "orders", "users"]) {
  test("Admin can read " + resource, { skip: !enabled || !adminToken }, async () => {
    const result = await request("GET", "/admin/" + resource, undefined, adminToken);
    assert.equal(result.status, 200);
    assert.ok(Array.isArray(result.json.data));
  });
}
test("Customer can read own orders", { skip: !enabled || !customerToken }, async () => {
  const result = await request("GET", "/orders", undefined, customerToken);
  assert.equal(result.status, 200);
  assert.ok(Array.isArray(result.json.data));
});
test("Customer cannot access admin users", { skip: !enabled || !customerToken }, async () => {
  assert.equal((await request("GET", "/admin/users", undefined, customerToken)).status, 403);
});
