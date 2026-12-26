import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import compression from "compression";
import morgan from "morgan";

import { env } from "../config/env.js";
import { LIMITS } from "../constants/index.js";

export function configureSecurity(app) {
  app.disable("x-powered-by");

  if (env.production) {
    app.set("trust proxy", 1);
  }

  app.use(helmet());

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.origins.includes(origin)) {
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

  app.use(compression());
  app.use(cookieParser());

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

  app.use(morgan(env.production ? "tiny" : "dev"));
}