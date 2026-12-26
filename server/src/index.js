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

// ==============================
// START SERVER
// ==============================

async function startServer() {
  try {
    // Connect MongoDB
    await connectDatabase();

    // Start Express server
    const server = app.listen(env.port, () => {
      console.log("\n==============================");
      console.log("Bartwal Sweet Shop Backend");
      console.log("==============================");

      console.log(
        `Server: http://localhost:${env.port}`
      );

      console.log(
        `Health: http://localhost:${env.port}${API_PREFIX}/health`
      );

      console.log(
        `Environment: ${
          env.production ? "Production" : "Development"
        }`
      );

      console.log("Server started successfully");

      console.log("==============================\n");
    });

    // HTTP server errors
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

    // Graceful shutdown
    registerShutdown(server);

  } catch (error) {
    console.error("\nServer startup failed");

    console.error("Error Name:", error.name);

    console.error(
      "Error Code:",
      error.code || "N/A"
    );

    if (!env.mongo) {
      console.error(
        "Check MONGODB_URI in server/.env"
      );
    }

    try {
      await disconnectDatabase();
    } finally {
      process.exit(1);
    }
  }
}

startServer();