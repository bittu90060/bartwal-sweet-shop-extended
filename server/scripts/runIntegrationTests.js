import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import assert from "node:assert/strict";

// ========================================
// CONFIGURATION
// ========================================

const SERVER_DIR = fileURLToPath(
  new URL("../", import.meta.url)
);

const NODE = process.execPath;

const HOST = "127.0.0.1";
const PORT = 5000;

const HEALTH_URL =
  `http://${HOST}:${PORT}/api/v1/health`;

const STARTUP_TIMEOUT = 45000;

let backend = null;
let activeTest = null;
let interrupted = false;

// ========================================
// VERIFY PORT AVAILABILITY
// ========================================

function verifyPortAvailable() {
  return new Promise((resolve, reject) => {
    const probe = createServer();

    probe.once("error", (error) => {
      reject(
        new Error(
          `Port ${PORT} is unavailable: ${error.code}. ` +
          "Stop the existing backend first."
        )
      );
    });

    probe.listen(PORT, HOST, () => {
      probe.close((error) => {
        if (error) return reject(error);
        resolve();
      });
    });
  });
}

// ========================================
// START CHILD PROCESS
// ========================================

function startProcess(args, extraEnv = {}) {
  const child = spawn(NODE, args, {
    cwd: SERVER_DIR,

    env: {
      ...process.env,
      ...extraEnv,
    },

    stdio: "inherit",
    windowsHide: true,
    shell: false,
  });

  const completion = new Promise((resolve) => {
    child.once("error", (error) => {
      resolve({
        code: 1,
        error,
      });
    });

    child.once("close", (code, signal) => {
      resolve({
        code,
        signal,
      });
    });
  });

  return {
    child,
    completion,
  };
}

// ========================================
// STOP CHILD PROCESS
// ========================================

async function stopProcess(processInfo) {
  if (!processInfo) return;

  const { child, completion } = processInfo;

  if (
    child.exitCode !== null ||
    child.signalCode !== null
  ) {
    await completion;
    return;
  }

  if (child.pid) {
    child.kill("SIGTERM");
  }

  const stopped = await Promise.race([
    completion.then(() => true),
    delay(5000, false, { ref: false }),
  ]);

  if (!stopped && child.pid) {
    child.kill("SIGKILL");
    await completion;
  }
}

// ========================================
// WAIT FOR BACKEND HEALTH
// ========================================

async function waitForBackend() {
  const deadline =
    Date.now() + STARTUP_TIMEOUT;

  while (Date.now() < deadline) {
    if (interrupted) {
      throw new Error("Testing interrupted");
    }

    if (
      backend.child.exitCode !== null ||
      backend.child.signalCode !== null ||
      !backend.child.pid
    ) {
      throw new Error(
        "Test backend exited before becoming ready"
      );
    }

    try {
      const response = await fetch(HEALTH_URL, {
        redirect: "error",
        signal: AbortSignal.timeout(2000),
      });

      if (response.ok) {
        const result = await response.json();

        if (
          result.success === true &&
          result.data?.database === "connected" &&
          result.data?.environment === "test" &&
          result.data?.server === "running"
        ) {
          assert.ok(
            result.data.uptime <= 60,
            "Expected a freshly started backend"
          );

          console.log(
            "Fresh isolated backend verified"
          );

          return;
        }
      }
    } catch (error) {
      if (error.name === "AssertionError") {
        throw error;
      }
    }

    await delay(500);
  }

  throw new Error(
    "Test backend health check timed out"
  );
}

// ========================================
// EXECUTE TEST SUITE
// ========================================

async function runSuite(name, args, extraEnv) {
  if (interrupted) {
    throw new Error("Testing interrupted");
  }

  console.log("\n==============================");
  console.log(name);
  console.log("==============================");

  activeTest = startProcess(args, extraEnv);

  const result = await activeTest.completion;

  activeTest = null;

  if (result.error) {
    throw result.error;
  }

  if (result.code !== 0) {
    throw new Error(
      `${name} failed with exit code ${result.code}`
    );
  }

  console.log(`${name} completed successfully`);
}

// ========================================
// CLEANUP
// ========================================

async function cleanup() {
  await stopProcess(activeTest);
  activeTest = null;

  if (backend) {
    console.log("\nStopping isolated test backend...");

    await stopProcess(backend);

    backend = null;

    console.log("Test backend process stopped");
  }
}

// ========================================
// INTERRUPT HANDLING
// ========================================

function handleInterrupt() {
  if (interrupted) return;

  interrupted = true;

  console.log("\nInterrupt received");

  void cleanup().catch(() => {
    process.exitCode = 1;
  });
}

process.once("SIGINT", handleInterrupt);
process.once("SIGTERM", handleInterrupt);

// ========================================
// MAIN INTEGRATION RUNNER
// ========================================

async function main() {
  try {
    console.log("==============================");
    console.log("BARTWAL INTEGRATION TEST RUNNER");
    console.log("==============================");

    await verifyPortAvailable();

    console.log(`Port ${PORT} is available`);

    backend = startProcess([
      path.join("src", "testServer.js"),
    ]);

    await waitForBackend();

    const testEnv = {
      NODE_ENV: "test",
      RUN_API_TESTS: "1",
      RUN_ADMIN_TESTS: "1",
      RUN_MANAGER_TESTS: "1",
      RUN_ORDER_TESTS: "1",
      TEST_API_URL:
        "http://localhost:5000/api/v1/",
    };

    // ====================================
    // AUTHENTICATED API TESTS
    // ====================================

    await runSuite(
      "AUTHENTICATED API TESTS",
      [
        "--env-file=.env.test",
        "scripts/runAuthenticatedApiTests.js",
      ],
      testEnv
    );

    // ====================================
    // ADMIN INTEGRATION TESTS
    // ====================================

    await runSuite(
      "ADMIN INTEGRATION TESTS",
      [
        "--env-file=.env.test",
        "--test",
        "tests/adminIntegration.test.js",
      ],
      testEnv
    );

    // ====================================
    // MANAGER INTEGRATION TESTS
    // ====================================

    await runSuite(
      "MANAGER INTEGRATION TESTS",
      [
        "--env-file=.env.test",
        "--test",
        "tests/manager.test.js",
      ],
      testEnv
    );

    // ====================================
    // ATOMIC PAYMENT TESTS
    // ====================================

    await runSuite(
      "ATOMIC PAYMENT TESTS",
      [
        "--env-file=.env.test",
        "--test",
        "tests/orderPayment.test.js",
      ],
      testEnv
    );

    if (interrupted) {
      throw new Error("Testing interrupted");
    }

    console.log("\n==============================");
    console.log("ALL INTEGRATION SUITES PASSED");
    console.log("==============================");

  } catch (error) {
    console.error(
      "\nIntegration runner failed:",
      error.message
    );

    process.exitCode = 1;

  } finally {
    await cleanup();
  }
}

await main();