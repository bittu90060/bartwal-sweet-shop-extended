import express from "express";

import helmet from "helmet";

import cors from "cors";

import cookieParser from "cookie-parser";

import compression from "compression";

import morgan from "morgan";

import { env } from "../config/env.js";

import { LIMITS } from "../constants/index.js";

// ========================================
// GLOBAL SECURITY MIDDLEWARE
// ========================================

export function configureSecurity(app) {
  app.disable("x-powered-by");

  // ========================================
  // REVERSE PROXY CONFIGURATION
  // ========================================

  if (env.production) {
    app.set("trust proxy", 1);
  }

  // ========================================
  // SECURITY HEADERS
  // ========================================

  app.use(helmet());

  // ========================================
  // CORS CONFIGURATION
  // ========================================

  app.use(
    cors({
      origin: (origin, callback) => {
        if (
          !origin ||
          env.origins.includes(origin)
        ) {
          return callback(null, true);
        }

        const error = new Error(
          "Origin not allowed by CORS"
        );

        error.status = 403;

        return callback(error);
      },

      credentials: true,
    })
  );

  // ========================================
  // COMPRESSION
  // ========================================

  app.use(compression());

  // ========================================
  // COOKIE PARSER
  // ========================================

  app.use(cookieParser());

  // ========================================
  // REQUEST LOGGING
  // ========================================

  app.use(
    morgan(
      env.production
        ? "tiny"
        : "dev"
    )
  );
}

// ========================================
// GENERAL REQUEST BODY PARSING
// ========================================

// Call this only after mounting routes
// that need the original raw request body.

export function configureBodyParsing(app) {
  app.use(
    express.json({
      limit: LIMITS.json,
    })
  );

  app.use(
    express.urlencoded({
      extended: false,

      limit: LIMITS.json,
    })
  );
}