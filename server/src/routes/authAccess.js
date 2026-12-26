import "dotenv/config";

import jwt from "jsonwebtoken";

import { User } from "../models/index.js";

import { ROLES } from "../constants/index.js";

import {
  fail,
  asyncHandler,
} from "./routeUtils.js";

// ========================================
// JWT CONFIGURATION
// ========================================

const secret = process.env.JWT_SECRET;

if (!secret || secret.length < 32) {
  throw new Error(
    "JWT_SECRET must contain at least 32 characters"
  );
}

// ========================================
// PROTECTED ROUTE
// ========================================

const protect = asyncHandler(
  async (req, res, next) => {
    const authorization =
      req.headers.authorization;

    if (
      !authorization ||
      !authorization.startsWith("Bearer ")
    ) {
      throw fail(
        401,
        "Unauthorized"
      );
    }

    let decoded;

    try {
      decoded = jwt.verify(
        authorization.slice(7),

        secret,

        {
          algorithms: ["HS256"],
        }
      );

    } catch {
      throw fail(
        401,
        "Invalid or expired token"
      );
    }

    if (
      !decoded ||
      typeof decoded.sub !== "string" ||
      !/^[a-f0-9]{24}$/i.test(decoded.sub)
    ) {
      throw fail(
        401,
        "Invalid access token"
      );
    }

    const user = await User.findById(
      decoded.sub
    );

    if (!user || !user.verified) {
      throw fail(
        401,
        "Unauthorized"
      );
    }

    // Prevent old tokens from gaining access
    // after a role change

    if (
      (decoded.av ?? 0) !==
      (user.authVersion ?? 0)
    ) {
      throw fail(
        401,
        "Permissions changed. Please login again."
      );
    }

    req.user = user;

    next();
  }
);

// ========================================
// STAFF ACCESS
// ========================================

const staff = (req, res, next) => {
  if (
    ![
      ROLES.ADMIN,
      ROLES.MANAGER,
    ].includes(req.user.role)
  ) {
    return next(
      fail(
        403,
        "Forbidden"
      )
    );
  }

  next();
};

// ========================================
// ADMIN ACCESS
// ========================================

const admin = (req, res, next) => {
  if (req.user.role !== ROLES.ADMIN) {
    return next(
      fail(
        403,
        "Admin access required"
      )
    );
  }

  next();
};

export { secret, protect, staff, admin };