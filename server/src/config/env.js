import "dotenv/config";
const {
  MONGODB_URI,
  PORT = "5000",
  CORS_ORIGINS = "",
  NODE_ENV = "development",
} = process.env;
if (
  !MONGODB_URI ||
  !CORS_ORIGINS ||
  !Number.isInteger(Number(PORT)) ||
  Number(PORT) < 1 ||
  Number(PORT) > 65535
)
  throw new Error("Invalid environment configuration");
export const env = {
  mongo: MONGODB_URI,
  port: Number(PORT),
  origins: CORS_ORIGINS.split(",").map((x) => x.trim()),
  production: NODE_ENV === "production",
};
