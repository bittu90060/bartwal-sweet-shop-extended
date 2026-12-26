import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

// ========================================
// TEST CONFIGURATION
// ========================================

const BASE_URL = "http://localhost:5000/api/v1";

const serverDirectory = fileURLToPath(
  new URL("../", import.meta.url)
);

const sessions = [];

// ========================================
// API REQUEST HELPER
// ========================================

async function request(
  method,
  endpoint,
  body,
  cookie
) {
  const headers = {
    Accept: "application/json",
  };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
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

  return {
    status: response.status,
    json: await response.json(),
    cookie: response.headers
      .get("set-cookie")
      ?.split(";")[0],
  };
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

  const health = await request(
    "GET",
    "/health"
  );

  assert.equal(
    health.status,
    200,
    "Test backend is unavailable"
  );

  assert.equal(
    health.json.success,
    true
  );

  assert.equal(
    health.json.data?.environment,
    "test",
    "Refusing to run against a non-test server"
  );

  assert.equal(
    health.json.data?.database,
    "connected",
    "Test database is not connected"
  );

  console.log("Test server verified");
}

// ========================================
// AUTOMATIC LOGIN
// ========================================

async function login(email, password, role) {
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

  // Track the session before further assertions.

  if (result.status === 200 && result.cookie) {
    sessions.push({
      role,
      cookie: result.cookie,
    });
  }

  assert.equal(
    result.status,
    200,
    `${role} login failed`
  );

  assert.equal(
    result.json.success,
    true
  );

  const data = result.json.data;

  assert.equal(
    data?.user?.role,
    role,
    "Unexpected user role"
  );

  assert.ok(
    result.cookie,
    "Session cookie missing"
  );

  assert.ok(
    data?.accessToken,
    "Access token missing"
  );

  console.log(`${role} login successful`);

  return data.accessToken;
}

// ========================================
// EXECUTE AUTHENTICATED API TESTS
// ========================================

function runApiTests(adminToken, customerToken) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [
        "--test",
        "tests/api.test.js",
      ],
      {
        cwd: serverDirectory,

        stdio: "inherit",

        shell: false,

        env: {
          ...process.env,

          RUN_API_TESTS: "1",

          TEST_API_URL:
            BASE_URL + "/",

          TEST_ADMIN_TOKEN:
            adminToken,

          TEST_CUSTOMER_TOKEN:
            customerToken,
        },
      }
    );

    child.once("error", reject);

    child.once("close", (code, signal) => {
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            `API tests failed: ${code ?? signal}`
          )
        );
      }
    });
  });
}

// ========================================
// SESSION CLEANUP
// ========================================

async function cleanupSessions() {
  let failed = false;

  for (const session of sessions) {
    try {
      const result = await request(
        "POST",
        "/auth/logout",
        {},
        session.cookie
      );

      assert.equal(
        result.status,
        200
      );

      console.log(
        `${session.role} session cleaned up`
      );
    } catch {
      failed = true;

      console.error(
        `${session.role} session cleanup failed`
      );
    }
  }

  sessions.length = 0;

  if (failed) {
    process.exitCode = 1;
  }
}

// ========================================
// MAIN TEST RUNNER
// ========================================

async function main() {
  console.log("==============================");
  console.log("AUTHENTICATED API TEST RUNNER");
  console.log("==============================");

  try {
    await verifyTestServer();

    const adminToken = await login(
      process.env.TEST_ADMIN_EMAIL,
      process.env.TEST_ADMIN_PASSWORD,
      "admin"
    );

    const customerToken = await login(
      process.env.TEST_CUSTOMER_EMAIL,
      process.env.TEST_CUSTOMER_PASSWORD,
      "customer"
    );

    console.log("Starting API integration tests...");

    await runApiTests(
      adminToken,
      customerToken
    );

    console.log("API test execution completed");

  } catch (error) {
    console.error(
      "Test runner failed:",
      error.message
    );

    process.exitCode = 1;

  } finally {
    await cleanupSessions();
  }

  if (!process.exitCode) {
    console.log("==============================");
    console.log("TEST RUNNER COMPLETED SUCCESSFULLY");
    console.log("==============================");
  }
}

await main();