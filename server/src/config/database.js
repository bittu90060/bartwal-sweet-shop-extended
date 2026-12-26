import mongoose from "mongoose";
import { env } from "./env.js";

mongoose.connection.on("disconnected", () => {
  console.warn("MongoDB disconnected");
});

mongoose.connection.on("reconnected", () => {
  console.log("MongoDB reconnected");
});

mongoose.connection.on("error", (error) => {
  console.error("MongoDB Error:", error.name);
});

export async function connectDatabase() {
  if (!env.mongo) {
    throw new Error("MongoDB URI is missing");
  }

  console.log("Connecting to MongoDB...");

  await mongoose.connect(env.mongo, {
    serverSelectionTimeoutMS: 10000,
  });

  console.log("MongoDB Connected Successfully");
  console.log("Database:", mongoose.connection.name);
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}