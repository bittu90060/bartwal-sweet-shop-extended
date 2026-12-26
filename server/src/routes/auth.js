import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import mongoose from "mongoose";
import rateLimit from "express-rate-limit";

import {
  User,
  Session,
  PendingRegistration,
} from "../models/index.js";

import {
  createReconciliationReport,
} from "../services/reconciliation.service.js";

import { ROLES, AUTH } from "../constants/index.js";

import {
  fail,
  ok,
  hash,
  normalizeEmail,
  validEmail,
  validPassword,
  asyncHandler,
} from "./routeUtils.js";

import { secret, protect } from "./authAccess.js";

import {
  getFirebaseAdminAuth,
} from "../config/firebase.js";

const r = express.Router();

// ========================================
// COOKIE CONFIGURATION
// ========================================

const cookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/api/v1/auth",
  maxAge: AUTH.refreshMs,
};

// ========================================
// AUTH RATE LIMITER
// ========================================

const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many requests. Try again later.",
  },
});

// ========================================
// ISSUE AUTH SESSION
// ========================================

// ========================================
// ISSUE AUTH SESSION
// ========================================

async function issue(user, res) {
  const authVersion =
    user.authVersion ?? 0;

  const token = crypto
    .randomBytes(48)
    .toString("hex");

  const accessToken = jwt.sign(
    {
      sub: user.id,
      av: authVersion,
    },

    secret,

    {
      expiresIn: AUTH.access,
    }
  );

  await Session.create({
    user: user.id,

    hash: hash(token),

    authVersion,

    expires: new Date(
      Date.now() + AUTH.refreshMs
    ),
  });

  res.cookie(
    "refresh",
    token,
    cookie
  );

  return ok(res, {
    accessToken,

    user: {
      name: user.name,

      email: user.email,

      role: user.role,

      branch: user.branch || null,
    },
  });
}

// ========================================
// BREVO EMAIL SERVICE
// ========================================

async function sendEmail(
  email,
  subject,
  textContent
) {
  const apiKey =
    process.env.BREVO_KEY?.trim();

  const sender =
    process.env.BREVO_SENDER?.trim();

  console.log(
    "========== EMAIL SERVICE =========="
  );

  console.log(
    "API Key configured:",
    Boolean(apiKey)
  );

  console.log(
    "Sender configured:",
    Boolean(sender)
  );

  if (!apiKey || !sender) {
    throw fail(
      503,
      "Email service not configured"
    );
  }

  let response;

  try {
    response = await fetch(
      "https://api.brevo.com/v3/smtp/email",
      {
        method: "POST",

        headers: {
          "api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },

        body: JSON.stringify({
          sender: {
            name: "Bartwal Sweet Shop",
            email: sender,
          },

          to: [{ email }],

          subject,

          textContent,
        }),

        signal: AbortSignal.timeout(15000),
      }
    );

  } catch (error) {
    console.error(
      "Brevo connection error:",
      error.name
    );

    throw fail(
      503,
      "Email service unavailable"
    );
  }

  const result = await response
    .json()
    .catch(() => ({}));

  console.log(
    "Brevo HTTP status:",
    response.status
  );

  if (!response.ok) {
    console.error(
      "Brevo error code:",
      result.code
    );

    throw fail(
      503,
      "Unable to send email"
    );
  }

  console.log(
    "Brevo Message ID:",
    result.messageId
  );

  console.log(
    "Email accepted successfully"
  );

  return result;
}

// ========================================
// SEND OTP FOR EXISTING UNVERIFIED USER
// ========================================

async function sendOtp(user) {
  if (
    user.otpSent &&
    Date.now() - user.otpSent.getTime() <
      AUTH.cooldown
  ) {
    throw fail(
      429,
      "Wait before resending OTP"
    );
  }

  const code = String(
    crypto.randomInt(100000, 1000000)
  );

  const otpHash = await bcrypt.hash(
    code,
    10
  );

  user.otp = otpHash;

  user.otpExpiry = new Date(
    Date.now() + AUTH.otpMs
  );

  user.otpSent = new Date();

  user.attempts = 0;

  await user.save();

  try {
    await sendEmail(
      user.email,

      "Bartwal Sweet Shop - Verification",

      `Your verification code is ${code}. Do not share this code.`
    );

  } catch (error) {
    await User.updateOne(
      {
        _id: user.id,
        otp: otpHash,
      },

      {
        $unset: {
          otp: 1,
          otpExpiry: 1,
          otpSent: 1,
        },
      }
    );

    throw error;
  }
}

// ========================================
// SEND PENDING REGISTRATION OTP
// ========================================

async function sendPendingOtp(email, name) {
  const now = new Date();

  const registering =
    typeof name === "string";

  const code = String(
    crypto.randomInt(100000, 1000000)
  );

  const otpHash = await bcrypt.hash(
    code,
    10
  );

  const filter = {
    email,

    $or: [
      {
        otpSent: {
          $exists: false,
        },
      },

      {
        otpSent: {
          $lte: new Date(
            now.getTime() - AUTH.cooldown
          ),
        },
      },
    ],
  };

  if (!registering) {
    filter.expiresAt = {
      $gt: now,
    };
  }

  const values = {
    otp: otpHash,

    otpExpiry: new Date(
      now.getTime() + AUTH.otpMs
    ),

    otpSent: now,

    attempts: 0,

    expiresAt: new Date(
      now.getTime() +
        24 * 60 * 60 * 1000
    ),
  };

  if (registering) {
    values.name = name;
    values.email = email;
  }

  let pending;

  try {
    pending =
      await PendingRegistration.findOneAndUpdate(
        filter,

        {
          $set: values,
        },

        {
          upsert: registering,
          returnDocument: "after",
          runValidators: true,
        }
      );

  } catch (error) {
    if (error.code === 11000) {
      throw fail(
        429,
        "Please wait before requesting another OTP"
      );
    }

    throw error;
  }

  if (!pending) {
    const exists =
      await PendingRegistration.exists({
        email,

        expiresAt: {
          $gt: now,
        },
      });

    if (exists) {
      throw fail(
        429,
        "Please wait before resending OTP"
      );
    }

    return false;
  }

  try {
    await sendEmail(
      email,

      "Bartwal Sweet Shop - Email Verification",

      `Your verification code is ${code}. Do not share this code.`
    );

    console.log(
      "Verification email accepted"
    );

    return true;

  } catch (error) {
    await PendingRegistration.updateOne(
      {
        _id: pending._id,
        otp: otpHash,
      },

      {
        $unset: {
          otp: 1,
          otpExpiry: 1,
          otpSent: 1,
        },
      }
    );

    throw error;
  }
}

// ========================================
// REGISTER
// ========================================

r.post(
  "/auth/register",

  authLimit,

  asyncHandler(async (req, res) => {
    const { name, email } =
      req.body || {};

    if (
      typeof name !== "string" ||
      name.trim().length < 2 ||
      name.trim().length > 100 ||
      !validEmail(email)
    ) {
      throw fail(
        400,
        "Enter valid name and email"
      );
    }

    const normalizedEmail =
      normalizeEmail(email);

    const existingUser =
      await User.exists({
        email: normalizedEmail,
      });

    if (existingUser) {
      throw fail(
        409,
        "Account already exists. Login or resend verification code."
      );
    }

    await sendPendingOtp(
      normalizedEmail,
      name.trim()
    );

    return ok(res, {
      message: "Verification code sent",

      verificationRequired: true,
    });
  })
);

// ========================================
// RESEND OTP
// ========================================

r.post(
  "/auth/resend",

  authLimit,

  asyncHandler(async (req, res) => {
    const { email } = req.body || {};

    if (!validEmail(email)) {
      throw fail(
        400,
        "Invalid email"
      );
    }

    const normalizedEmail =
      normalizeEmail(email);

    const user = await User.findOne({
      email: normalizedEmail,
    }).select("+otp +otpSent");

    if (user && !user.verified) {
      await sendOtp(user);
    } else if (!user) {
      await sendPendingOtp(
        normalizedEmail
      );
    }

    return ok(res, {
      message:
        "If verification is required, a code will be sent",
    });
  })
);

// ========================================
// VERIFY OTP AND CREATE USER
// ========================================

r.post(
  "/auth/verify",

  authLimit,

  asyncHandler(async (req, res) => {
    const {
      email,
      code,
      password,
    } = req.body || {};

    if (
      !validEmail(email) ||
      !/^\d{6}$/.test(String(code || ""))
    ) {
      throw fail(
        400,
        "Invalid code"
      );
    }

    const normalizedEmail =
      normalizeEmail(email);

    const user = await User.findOne({
      email: normalizedEmail,
    }).select("+otp +otpExpiry +attempts");

    // ========================================
    // EXISTING UNVERIFIED ACCOUNT
    // ========================================

    if (user) {
      if (
        user.verified ||
        !user.otp ||
        !user.otpExpiry ||
        user.otpExpiry <= Date.now()
      ) {
        throw fail(
          400,
          "Invalid or expired code"
        );
      }

      const attempt = await User.updateOne(
        {
          _id: user.id,

          verified: false,

          otp: user.otp,

          otpExpiry: {
            $gt: new Date(),
          },

          attempts: {
            $lt: AUTH.attempts,
          },
        },

        {
          $inc: {
            attempts: 1,
          },
        }
      );

      if (!attempt.modifiedCount) {
        throw fail(
          400,
          "Invalid code or too many attempts"
        );
      }

      const matched =
        await bcrypt.compare(
          String(code),
          user.otp
        );

      if (!matched) {
        throw fail(
          400,
          "Invalid code"
        );
      }

      if (!validPassword(password)) {
        throw fail(
          400,
          "Enter a new password of at least 8 characters"
        );
      }

      const verifiedUser =
        await User.findOneAndUpdate(
          {
            _id: user.id,

            verified: false,

            otp: user.otp,

            otpExpiry: {
              $gt: new Date(),
            },
          },

          {
            $set: {
              verified: true,

              password: await bcrypt.hash(
                password,
                12
              ),

              attempts: 0,
            },

            $unset: {
              otp: 1,
              otpExpiry: 1,
              otpSent: 1,
            },
          },

          {
            returnDocument: "after",
          }
        );

      if (!verifiedUser) {
        throw fail(
          400,
          "Invalid code"
        );
      }

      return issue(verifiedUser, res);
    }

    // ========================================
    // NEW REGISTRATION
    // ========================================

    if (!validPassword(password)) {
      throw fail(
        400,
        "Create a password of at least 8 characters"
      );
    }

    const pending =
      await PendingRegistration.findOne({
        email: normalizedEmail,

        expiresAt: {
          $gt: new Date(),
        },
      }).select("+otp");

    if (
      !pending ||
      !pending.otp ||
      !pending.otpExpiry ||
      pending.otpExpiry <= new Date()
    ) {
      throw fail(
        400,
        "Invalid or expired OTP. Register again or resend OTP."
      );
    }

    const attempt =
      await PendingRegistration.updateOne(
        {
          _id: pending._id,

          otp: pending.otp,

          otpExpiry: {
            $gt: new Date(),
          },

          expiresAt: {
            $gt: new Date(),
          },

          attempts: {
            $lt: AUTH.attempts,
          },
        },

        {
          $inc: {
            attempts: 1,
          },
        }
      );

    if (!attempt.modifiedCount) {
      throw fail(
        400,
        "Invalid OTP or too many attempts"
      );
    }

    const matched =
      await bcrypt.compare(
        String(code),
        pending.otp
      );

    if (!matched) {
      throw fail(
        400,
        "Invalid OTP"
      );
    }

    const hashedPassword =
      await bcrypt.hash(password, 12);

    let verifiedUser;

    // Create user and remove pending registration
    // within a MongoDB transaction.

    try {
      await mongoose.connection.transaction(
        async (session) => {
          const claimed =
            await PendingRegistration.findOneAndDelete(
              {
                _id: pending._id,

                otp: pending.otp,

                otpExpiry: {
                  $gt: new Date(),
                },

                expiresAt: {
                  $gt: new Date(),
                },
              },

              {
                session,
              }
            );

          if (!claimed) {
            throw fail(
              400,
              "OTP expired or already used"
            );
          }

          [verifiedUser] =
            await User.create(
              [
                {
                  name: claimed.name,

                  email: claimed.email,

                  password: hashedPassword,

                  role: ROLES.CUSTOMER,

                  verified: true,

                  attempts: 0,
                },
              ],

              {
                session,
              }
            );
        }
      );

    } catch (error) {
      if (error.code === 11000) {
        throw fail(
          409,
          "Account already exists"
        );
      }

      throw error;
    }

    console.log(
      "Email verified and account created successfully"
    );

    return issue(verifiedUser, res);
  })
);

// ========================================
// LOGIN
// ========================================

r.post(
  "/auth/login",

  authLimit,

  asyncHandler(async (req, res) => {
    const {
      email,
      password,
      staff,
    } = req.body || {};

    if (
      !validEmail(email) ||
      typeof password !== "string" ||
      !password ||
      Buffer.byteLength(
        password,
        "utf8"
      ) > 72
    ) {
      throw fail(
        400,
        "Email and password are required"
      );
    }

    const user = await User.findOne({
      email: normalizeEmail(email),
    }).select("+password");

    if (!user || !user.password) {
      throw fail(
        401,
        "Invalid credentials"
      );
    }

    const passwordMatched =
      await bcrypt.compare(
        password,
        user.password
      );

    if (!passwordMatched) {
      throw fail(
        401,
        "Invalid credentials"
      );
    }

    if (!user.verified) {
      throw fail(
        403,
        "Please verify your email first"
      );
    }

    if (
      staff &&
      ![
        ROLES.ADMIN,
        ROLES.MANAGER,
      ].includes(user.role)
    ) {
      throw fail(
        403,
        "Staff access required"
      );
    }

    console.log(
      "Login successful. Role:",
      user.role
    );

    return issue(user, res);
  })
);

// ========================================
// REFRESH TOKEN
// ========================================

// ========================================
// REFRESH TOKEN
// ========================================

r.post(
  "/auth/refresh",

  asyncHandler(async (req, res) => {
    const token = req.cookies?.refresh;

    if (!token) {
      throw fail(
        401,
        "Session expired"
      );
    }

    const session =
      await Session.findOneAndDelete({
        hash: hash(token),

        expires: {
          $gt: new Date(),
        },
      });

    if (!session) {
      throw fail(
        401,
        "Session expired"
      );
    }

    const user = await User.findById(
      session.user
    );

    if (
      !user?.verified ||

      (session.authVersion ?? 0) !==
        (user.authVersion ?? 0)
    ) {
      res.clearCookie("refresh", {
        ...cookie,
        maxAge: undefined,
      });

      throw fail(
        401,
        "Session expired. Please login again."
      );
    }

    return issue(user, res);
  })
);

// ========================================
// LOGOUT
// ========================================

r.post(
  "/auth/logout",

  asyncHandler(async (req, res) => {
    const token = req.cookies?.refresh;

    if (token) {
      await Session.deleteOne({
        hash: hash(token),
      });
    }

    res.clearCookie("refresh", {
      ...cookie,
      maxAge: undefined,
    });

    return ok(res, null);
  })
);

// ========================================
// LOGOUT ALL DEVICES
// ========================================

r.post(
  "/auth/logout-all",

  protect,

  asyncHandler(async (req, res) => {
    await Session.deleteMany({
      user: req.user.id,
    });

    res.clearCookie("refresh", {
      ...cookie,
      maxAge: undefined,
    });

    return ok(res, null);
  })
);

// ========================================
// FORGOT PASSWORD
// ========================================

r.post(
  "/auth/forgot",

  authLimit,

  asyncHandler(async (req, res) => {
    const { email } = req.body || {};

    if (!validEmail(email)) {
      throw fail(
        400,
        "Invalid email"
      );
    }

    const user = await User.findOne({
      email: normalizeEmail(email),

      verified: true,
    }).select("+resetSent");

    if (
      user &&
      (
        !user.resetSent ||
        Date.now() -
          user.resetSent.getTime() >
          AUTH.cooldown
      )
    ) {
      const token = crypto
        .randomBytes(32)
        .toString("hex");

      const resetHash = hash(token);

      user.resetHash = resetHash;

      user.resetExpiry = new Date(
        Date.now() + AUTH.otpMs
      );

      user.resetSent = new Date();

      await user.save();

      try {
        await sendEmail(
          user.email,

          "Bartwal Sweet Shop - Password Reset",

          `Your password reset code is: ${token}`
        );

      } catch (error) {
        await User.updateOne(
          {
            _id: user.id,
            resetHash,
          },

          {
            $unset: {
              resetHash: 1,
              resetExpiry: 1,
              resetSent: 1,
            },
          }
        );

        console.error(
          "Password reset email failed:",
          error.name
        );
      }
    }

    return ok(res, {
      message:
        "If the account exists, a reset code will be sent",
    });
  })
);

// ========================================
// RESET PASSWORD
// ========================================

r.post(
  "/auth/reset",

  authLimit,

  asyncHandler(async (req, res) => {
    const {
      email,
      code,
      password,
    } = req.body || {};

    if (
      !validEmail(email) ||
      !validPassword(password) ||
      typeof code !== "string" ||
      !/^[a-f0-9]{64}$/.test(code)
    ) {
      throw fail(
        400,
        "Invalid input"
      );
    }

    const user =
      await User.findOneAndUpdate(
        {
          email: normalizeEmail(email),

          verified: true,

          resetHash: hash(code),

          resetExpiry: {
            $gt: new Date(),
          },
        },

        {
          $set: {
            password: await bcrypt.hash(
              password,
              12
            ),
          },

          $unset: {
            resetHash: 1,
            resetExpiry: 1,
            resetSent: 1,
          },
        },

        {
          returnDocument: "after",
        }
      );

    if (!user) {
      throw fail(
        400,
        "Invalid or expired reset code"
      );
    }

    await Session.deleteMany({
      user: user.id,
    });

    return ok(res, {
      message: "Password reset successful",
    });
  })
);

// ========================================
// FIREBASE ERROR LOGGER
// ========================================

function logFirebaseError(stage, error) {
  console.error(
    `\n========== FIREBASE ${stage} ERROR ==========`
  );

  console.error(
    "Error Name:",
    error.name || "Unknown"
  );

  console.error(
    "Error Code:",
    error.code || "N/A"
  );

  // Detailed errors only in development

  if (
    process.env.NODE_ENV !== "production"
  ) {
    console.error(
      "Error Message:",
      error.message || "Unknown error"
    );
  }

  console.error(
    "============================================\n"
  );
}

// ========================================
// GOOGLE FIREBASE LOGIN
// ========================================

r.post(
  "/auth/google",

  authLimit,

  asyncHandler(async (req, res) => {
    const { idToken } = req.body || {};

    // ========================================
    // VALIDATE GOOGLE ID TOKEN
    // ========================================

    if (
      typeof idToken !== "string" ||
      !idToken.trim() ||
      idToken.length > 16384
    ) {
      throw fail(
        400,
        "Google ID token is required"
      );
    }

    // ========================================
    // CHECK FIREBASE CONFIGURATION
    // ========================================

    if (
      !process.env.FIREBASE_PROJECT_ID?.trim()
    ) {
      console.error(
        "FIREBASE_PROJECT_ID is missing"
      );

      throw fail(
        503,
        "Google login is not configured"
      );
    }

    if (
      !process.env.GOOGLE_APPLICATION_CREDENTIALS
    ) {
      console.warn(
        "GOOGLE_APPLICATION_CREDENTIALS is missing"
      );
    }

    // ========================================
    // INITIALIZE FIREBASE ADMIN
    // ========================================

    let firebaseAuth;

    try {
      firebaseAuth =
        getFirebaseAdminAuth();

      if (
        process.env.NODE_ENV !== "production"
      ) {
        console.log(
          "Firebase Admin initialized"
        );

        console.log(
          "Firebase Project:",
          process.env.FIREBASE_PROJECT_ID
        );
      }

    } catch (error) {
      logFirebaseError(
        "INITIALIZATION",
        error
      );

      throw fail(
        503,
        "Google login is not configured"
      );
    }

    // ========================================
    // VERIFY FIREBASE ID TOKEN
    // ========================================

    let decoded;

    try {
      decoded =
        await firebaseAuth.verifyIdToken(
          idToken,
          true
        );

      if (
        process.env.NODE_ENV !== "production"
      ) {
        console.log(
          "Firebase ID token verified successfully"
        );
      }

    } catch (error) {
      logFirebaseError(
        "VERIFICATION",
        error
      );

      const invalidTokenErrors = [
        "auth/argument-error",
        "auth/invalid-argument",
        "auth/invalid-id-token",
        "auth/id-token-expired",
        "auth/id-token-revoked",
        "auth/user-disabled",
        "auth/user-not-found",
      ];

      if (
        invalidTokenErrors.includes(
          error.code
        )
      ) {
        throw fail(
          401,
          "Invalid or expired Google session"
        );
      }

      throw fail(
        503,
        "Google login temporarily unavailable"
      );
    }

    // ========================================
    // ACCEPT VERIFIED GOOGLE ACCOUNTS ONLY
    // ========================================

    if (
      decoded.firebase?.sign_in_provider !==
        "google.com" ||

      decoded.email_verified !== true ||

      typeof decoded.uid !== "string" ||

      !decoded.uid ||

      !validEmail(decoded.email)
    ) {
      throw fail(
        401,
        "Verified Google account required"
      );
    }

    const email =
      normalizeEmail(decoded.email);

    const firebaseUid =
      decoded.uid;

    // ========================================
    // FIND EXISTING GOOGLE USER
    // ========================================

    let user = await User.findOne({
      firebaseUid,
    });

    if (user) {
      if (
        user.role !== ROLES.CUSTOMER ||

        !user.verified ||

        normalizeEmail(user.email) !== email
      ) {
        throw fail(
          403,
          "Google login is unavailable for this account"
        );
      }

      console.log(
        "Google customer login successful"
      );

      return issue(user, res);
    }

    // ========================================
    // PREVENT ACCOUNT DUPLICATION
    // ========================================

    const existingUser =
      await User.findOne({
        email,
      });

    if (existingUser) {
      throw fail(
        409,
        "Account already exists. Please login using your existing method."
      );
    }

    // ========================================
    // PREPARE GOOGLE USER NAME
    // ========================================

    const name =
      typeof decoded.name === "string"
        ? decoded.name.trim().slice(0, 100)
        : "";

    // ========================================
    // CREATE NEW GOOGLE CUSTOMER
    // ========================================

    try {
      user = await User.create({
        name:
          name.length >= 2
            ? name
            : "Customer",

        email,

        firebaseUid,

        role: ROLES.CUSTOMER,

        verified: true,

        attempts: 0,
      });

      console.log(
        "Google customer account created successfully"
      );

    } catch (error) {
      console.error(
        "Google user creation failed:",
        error.name,
        error.code || "N/A"
      );

      if (error.code === 11000) {
        throw fail(
          409,
          "Account already exists. Please try signing in again."
        );
      }

      throw error;
    }

    // ========================================
    // ISSUE JWT ACCESS AND REFRESH TOKEN
    // ========================================

    return issue(user, res);
  })
);

// ========================================
// EXPORT AUTH ROUTER
// ========================================


// ========================================
// CHANGE PASSWORD
// ========================================

r.post(
  "/auth/change-password",

  authLimit,

  protect,

  asyncHandler(async (req, res) => {
    const {
      currentPassword,
      newPassword,
    } = req.body || {};

    // Validate current password

    if (
      typeof currentPassword !== "string" ||
      !currentPassword ||
      Buffer.byteLength(
        currentPassword,
        "utf8"
      ) > 72
    ) {
      throw fail(
        400,
        "Enter your current password"
      );
    }

    // Validate new password

    if (!validPassword(newPassword)) {
      throw fail(
        400,
        "New password must contain at least 8 characters"
      );
    }

    if (currentPassword === newPassword) {
      throw fail(
        400,
        "New password must be different"
      );
    }

    // Find authenticated user

    const user = await User.findById(
      req.user.id
    ).select("+password");

    if (!user || !user.verified) {
      throw fail(
        404,
        "Account not found"
      );
    }

    // Google-only account

    if (!user.password) {
      throw fail(
        400,
        "Please use Forgot Password to set an account password first"
      );
    }

    // Verify current password

    const matched = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!matched) {
      throw fail(
        400,
        "Current password is incorrect"
      );
    }

    // Hash new password

    const newPasswordHash =
      await bcrypt.hash(newPassword, 12);

    // Update password and invalidate refresh sessions

    await mongoose.connection.transaction(
      async (session) => {
        const result = await User.updateOne(
          {
            _id: user._id,
            password: user.password,
          },

          {
            $set: {
              password: newPasswordHash,
            },

            $unset: {
              resetHash: 1,
              resetExpiry: 1,
              resetSent: 1,
            },
          },

          { session }
        );

        if (!result.modifiedCount) {
          throw fail(
            409,
            "Password already changed. Please login again"
          );
        }

        await Session.deleteMany(
          {
            user: user._id,
          },
          { session }
        );
      }
    );

    // Clear refresh cookie

    res.clearCookie("refresh", {
      ...cookie,
      maxAge: undefined,
    });

    console.log(
      "Password changed successfully"
    );

    return ok(res, {
      message:
        "Password changed successfully. Please login again.",
    });
  })
);



export default r;