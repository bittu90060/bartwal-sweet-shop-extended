import "dotenv/config";

import { createServer } from "node:http";

import app from "./app.js";

import { env } from "./config/env.js";

import { API_PREFIX } from "./constants/index.js";

import {
  connectDatabase,
  disconnectDatabase,
} from "./config/database.js";

import {
  registerShutdown,
} from "./utils/shutdown.js";

// ========================================
// START HTTP SERVER
// ========================================

function listenServer(server, host) {
  return new Promise((resolve, reject) => {
    function onError(error) {
      server.off("listening", onListening);
      reject(error);
    }

    function onListening() {
      server.off("error", onError);
      resolve();
    }

    server.once("error", onError);
    server.once("listening", onListening);

    server.listen(env.port, host);
  });
}

// ========================================
// START APPLICATION
// ========================================

async function startServer() {
  let server;

  try {
    // Connect MongoDB

    await connectDatabase();

    // Test server is accessible locally only

    const host =
      env.nodeEnv === "test"
        ? "127.0.0.1"
        : "0.0.0.0";

    // Create HTTP server

    server = createServer(app);

    // Wait for successful port binding

    await listenServer(server, host);

    // ====================================
    // HTTP SERVER ERRORS
    // ====================================

    server.on("error", async (error) => {
      console.error(
        "HTTP Server Error:",
        error.code || error.name
      );

      try {
        await disconnectDatabase();
      } finally {
        process.exit(1);
      }
    });

    // ====================================
    // GRACEFUL SHUTDOWN
    // ====================================

    registerShutdown(server);

    // ====================================
    // SUCCESS MESSAGE
    // ====================================

    console.log(
      "\n=============================="
    );

    console.log(
      "Bartwal Sweet Shop Backend"
    );

    console.log(
      "=============================="
    );

    console.log(`Host: ${host}`);

    console.log(`Port: ${env.port}`);

    console.log(
      `Environment: ${env.nodeEnv}`
    );

    console.log(
      `Health endpoint: ${API_PREFIX}/health`
    );

    console.log(
      "Server started successfully"
    );

    console.log(
      "==============================\n"
    );

  } catch (error) {
    console.error(
      "\nServer startup failed"
    );

    console.error(
      "Error Name:",
      error.name
    );

    console.error(
      "Error Code:",
      error.code || "N/A"
    );

    if (error.code === "EADDRINUSE") {
      console.error(
        `Port ${env.port} is already in use.`
      );

      console.error(
        "Stop the existing server before restarting."
      );
    }

    if (server?.listening) {
      await new Promise((resolve) => {
        server.close(() => resolve());
      });
    }

    try {
      await disconnectDatabase();
    } finally {
      process.exit(1);
    }
  }
}

// ========================================
// INITIALIZE APPLICATION
// ========================================

startServer();