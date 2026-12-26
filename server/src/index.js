import "dotenv/config";

import app from "./app.js";

import { env } from "./config/env.js";

import {
  API_PREFIX,
} from "./constants/index.js";

import {
  connectDatabase,
  disconnectDatabase,
} from "./config/database.js";

import {
  registerShutdown,
} from "./utils/shutdown.js";

// ========================================
// START SERVER
// ========================================

async function startServer() {
  try {
    // CONNECT MONGODB

    await connectDatabase();

    // START EXPRESS SERVER

    const server = app.listen(
      env.port,
      "0.0.0.0",
      () => {
        console.log(
          "\n=============================="
        );

        console.log(
          "Bartwal Sweet Shop Backend"
        );

        console.log(
          "=============================="
        );

        console.log(
          `Port: ${env.port}`
        );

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
      }
    );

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