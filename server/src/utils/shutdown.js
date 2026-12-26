import {
  disconnectDatabase,
} from "../config/database.js";

export function registerShutdown(server) {
  let shuttingDown = false;

  const shutdown = async (signal) => {
    if (shuttingDown) return;

    shuttingDown = true;

    console.log(`Received ${signal}`);
    console.log("Shutting down server...");

    try {
      if (server) {
        await new Promise((resolve, reject) => {
          server.close((error) => {
            if (error) return reject(error);
            resolve();
          });
        });
      }

      await disconnectDatabase();

      console.log("Server stopped successfully");

      process.exit(0);
    } catch (error) {
      console.error("Shutdown failed:", error.name);

      process.exit(1);
    }
  };

  process.once("SIGINT", () => shutdown("SIGINT"));

  process.once("SIGTERM", () => shutdown("SIGTERM"));
}