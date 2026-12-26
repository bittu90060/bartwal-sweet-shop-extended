import "dotenv/config";

// ========================================
// ENVIRONMENT VARIABLES
// ========================================

const {
  MONGODB_URI = "",
  PORT = "5000",
  CORS_ORIGINS = "",
  NODE_ENV = "development",
  JWT_SECRET = "",
} = process.env;

// ========================================
// VALIDATE ENVIRONMENT MODE
// ========================================

const allowedEnvironments = [
  "development",
  "production",
  "test",
];

if (!allowedEnvironments.includes(NODE_ENV)) {
  throw new Error(
    "Invalid NODE_ENV configuration"
  );
}

const production =
  NODE_ENV === "production";

// ========================================
// VALIDATE SERVER PORT
// ========================================

const port = Number(PORT);

if (
  !/^\d+$/.test(PORT.trim()) ||
  !Number.isInteger(port) ||
  port < 1 ||
  port > 65535
) {
  throw new Error(
    "Invalid PORT configuration"
  );
}

// ========================================
// VALIDATE MONGODB URI
// ========================================

const mongo = MONGODB_URI.trim();

if (!mongo) {
  throw new Error(
    "MONGODB_URI is required"
  );
}

if (
  !mongo.startsWith("mongodb://") &&
  !mongo.startsWith("mongodb+srv://")
) {
  throw new Error(
    "Invalid MONGODB_URI configuration"
  );
}

// ========================================
// VALIDATE CORS ORIGINS
// ========================================

function parseOrigins(value) {
  const entries = value
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (!entries.length) {
    throw new Error(
      "CORS_ORIGINS is required"
    );
  }

  const origins = entries.map((entry) => {
    let url;

    try {
      url = new URL(entry);
    } catch {
      throw new Error(
        "Invalid URL in CORS_ORIGINS"
      );
    }

    if (
      !["http:", "https:"].includes(
        url.protocol
      )
    ) {
      throw new Error(
        "Invalid CORS origin protocol"
      );
    }

    if (
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      throw new Error(
        "CORS_ORIGINS must contain origins only"
      );
    }

    if (
      production &&
      url.protocol !== "https:"
    ) {
      throw new Error(
        "Production CORS origins must use HTTPS"
      );
    }

    return url.origin;
  });

  return [...new Set(origins)];
}

const origins = parseOrigins(CORS_ORIGINS);

// ========================================
// PRODUCTION JWT VALIDATION
// ========================================

if (
  production &&
  JWT_SECRET.trim().length < 32
) {
  throw new Error(
    "Production JWT_SECRET must contain at least 32 characters"
  );
}

// ========================================
// EXPORT ENVIRONMENT CONFIGURATION
// ========================================

export const env = Object.freeze({
  mongo,

  port,

  origins: Object.freeze(origins),

  production,

  nodeEnv: NODE_ENV,
});