import mongoose from "mongoose";
import { ROLES, STATUS } from "../constants/index.js";

const { Schema } = mongoose;

const id = Schema.Types.ObjectId;

// ========================================
// MODEL HELPER
// ========================================

const model = (name, fields) =>
  mongoose.model(
    name,

    new Schema(fields, {
      timestamps: true,
    })
  );

// ========================================
// USER MODEL
// ========================================

export const User = model("User", {
  email: {
    type: String,
    unique: true,
    required: true,
    lowercase: true,
    trim: true,
  },

  name: {
    type: String,
    trim: true,
  },

  password: String,

  // Firebase Google Login

  firebaseUid: {
    type: String,
    unique: true,
    sparse: true,
    trim: true,
  },

  // USER ROLE

  role: {
    type: String,
    enum: Object.values(ROLES),
    default: ROLES.CUSTOMER,
  },

  branch: id,

  // AUTHORIZATION VERSION

  authVersion: {
    type: Number,
    default: 0,
    min: 0,
  },

  // ROLE CHANGE AUDIT

  roleChangedAt: Date,

  roleChangedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
  },

  verified: {
    type: Boolean,
    default: false,
  },

  // EMAIL VERIFICATION

  otp: String,

  otpExpiry: Date,

  attempts: {
    type: Number,
    default: 0,
  },

  otpSent: Date,

  // PASSWORD RESET

  resetHash: String,

  resetExpiry: Date,

  resetSent: Date,
});

// ========================================
// SESSION MODEL
// ========================================

export const Session = model("Session", {
  user: id,

  hash: {
    type: String,
    unique: true,
  },

  authVersion: {
    type: Number,
    default: 0,
    min: 0,
  },

  expires: {
    type: Date,

    index: {
      expires: 0,
    },
  },
});

// ========================================
// CATEGORY MODEL
// ========================================

export const Category = model("Category", {
  name: {
    type: String,
    required: true,
    trim: true,
  },

  slug: {
    type: String,
    unique: true,
  },

  position: Number,
});

// ========================================
// BRANCH MODEL
// ========================================

const branchSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    // Existing fields retained for compatibility

    authVersion: {
      type: Number,
      default: 0,
      min: 0,
    },

    roleChangedAt: Date,

    roleChangedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },

    // ========================================
    // GEOJSON LOCATION
    // Coordinates: [longitude, latitude]
    // ========================================

    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
        required: true,
      },

      coordinates: {
        type: [Number],
        required: true,

        validate: {
          validator: (coordinates) =>
            Array.isArray(coordinates) &&
            coordinates.length === 2 &&
            Number.isFinite(coordinates[0]) &&
            Number.isFinite(coordinates[1]) &&
            coordinates[0] >= -180 &&
            coordinates[0] <= 180 &&
            coordinates[1] >= -90 &&
            coordinates[1] <= 90,

          message: "Invalid branch coordinates",
        },
      },
    },

    // DELIVERY RADIUS

    deliveryRadiusKm: {
      type: Number,
      required: true,
      min: 0.1,

      validate: {
        validator: Number.isFinite,

        message: "Invalid delivery radius",
      },
    },

    // PIN CODE SUPPORT

    deliveryPincodes: {
      type: [String],
      default: [],
    },

    // BRANCH STATUS

    active: {
      type: Boolean,
      default: true,
    },
  },

  {
    timestamps: true,
  }
);

// ========================================
// BRANCH GEOSPATIAL INDEX
// ========================================

branchSchema.index({
  location: "2dsphere",
});

export const Branch = mongoose.model(
  "Branch",
  branchSchema
);

// ========================================
// PRODUCT MODEL
// ========================================

const productSchema = new Schema(
  {
    name: String,

    slug: {
      type: String,
      unique: true,
    },

    category: id,

    ingredients: [String],

    allergens: [String],

    origin: String,

    shelfLife: String,

    veg: Boolean,

    sugarFree: Boolean,

    image: String,

    variants: [
      {
        sku: String,

        weight: String,

        price: {
          type: Number,
          min: 0,
        },
      },
    ],
  },

  {
    timestamps: true,
  }
);

// ========================================
// PRODUCT SEARCH INDEX
// ========================================

productSchema.index({
  name: "text",
  ingredients: "text",
});

export const Product = mongoose.model(
  "Product",
  productSchema
);

// ========================================
// INVENTORY MODEL
// ========================================

const inventorySchema = new Schema(
  {
    branch: id,

    product: id,

    sku: String,

    stock: {
      type: Number,
      min: 0,

      validate: {
        validator: Number.isInteger,

        message: "Stock must be a whole number",
      },
    },
  },

  {
    timestamps: true,
  }
);

// ========================================
// UNIQUE BRANCH PRODUCT SKU INVENTORY
// ========================================

inventorySchema.index(
  {
    branch: 1,
    product: 1,
    sku: 1,
  },

  {
    unique: true,
  }
);

export const Inventory = mongoose.model(
  "Inventory",
  inventorySchema
);

// ========================================
// ORDER MODEL
// ========================================

const orderSchema = new Schema(
  {
    // ORDER OWNER

    user: {
      type: id,
      required: true,
    },

    // ASSIGNED DELIVERY BRANCH

    branch: {
      type: id,
      required: true,
    },

    // PRODUCT SNAPSHOTS

    items: [Schema.Types.Mixed],

    // CUSTOMER DELIVERY ADDRESS

    address: Schema.Types.Mixed,

    // SERVER CALCULATED TOTAL

    total: {
      type: Number,
      min: 0,
      required: true,
    },

    // ========================================
    // TASK 8.3 — DELIVERY ESTIMATE SNAPSHOT
    // ========================================

    deliveryEstimate: {
      estimatedMinutes: {
        type: Number,
        min: 1,
        max: 1440,

        validate: {
          validator: Number.isInteger,

          message:
            "Delivery estimate must be a whole number",
        },
      },

      branchName: {
        type: String,
        trim: true,
      },

      distanceKm: {
        type: Number,
        min: 0,

        validate: {
          validator: Number.isFinite,

          message: "Invalid delivery distance",
        },
      },
    },

    // ========================================
    // PAYMENT INFORMATION
    // ========================================

    paymentId: String,

    razorpayOrder: String,

    // ========================================
    // ORDER STATUS
    // ========================================

    status: {
      type: String,

      enum: Object.values(STATUS),

      default: STATUS.PENDING,
    },

    // ========================================
    // ORDER STATUS HISTORY
    // ========================================

    statusHistory: [
      {
        status: {
          type: String,

          enum: Object.values(STATUS),

          required: true,
        },

        at: {
          type: Date,

          default: Date.now,
        },

        changedBy: {
          type: Schema.Types.ObjectId,

          ref: "User",
        },

        changedByRole: {
          type: String,

          enum: Object.values(ROLES),
        },
      },
    ],

    // PAYMENT CONFIRMATION DATE

    paidAt: Date,

    // ========================================
    // PAYMENT RECONCILIATION
    // ========================================

    // Captured payment awaiting fulfillment.
    // Retained if inventory transaction fails.

    paymentReview: {
      paymentId: String,

      reason: String,

      detectedAt: Date,
    },
  },

  {
    timestamps: true,
  }
);

// ========================================
// UNIQUE PAYMENT ID INDEX
// ========================================

orderSchema.index(
  {
    paymentId: 1,
  },

  {
    unique: true,

    partialFilterExpression: {
      paymentId: {
        $type: "string",
      },
    },

    name: "unique_order_payment_id",
  }
);

// ========================================
// UNIQUE RAZORPAY ORDER ID INDEX
// ========================================

orderSchema.index(
  {
    razorpayOrder: 1,
  },

  {
    unique: true,

    partialFilterExpression: {
      razorpayOrder: {
        $type: "string",
      },
    },

    name: "unique_razorpay_order_id",
  }
);

// ========================================
// CUSTOMER ORDER QUERY INDEX
// ========================================

orderSchema.index({
  user: 1,

  createdAt: -1,
});

// ========================================
// BRANCH ORDER QUERY INDEX
// ========================================

orderSchema.index({
  branch: 1,

  status: 1,

  createdAt: -1,
});

export const Order = mongoose.model(
  "Order",
  orderSchema
);

// ========================================
// PAGE MODEL
// ========================================

export const Page = model("Page", {
  slug: {
    type: String,
    unique: true,
  },

  title: String,

  content: String,
});

// ========================================
// REVIEW MODEL
// ========================================

const reviewSchema = new Schema(
  {
    user: id,

    product: id,

    rating: {
      type: Number,
      min: 1,
      max: 5,
    },

    comment: String,
  },

  {
    timestamps: true,
  }
);

// ========================================
// ONE REVIEW PER USER PER PRODUCT
// ========================================

reviewSchema.index(
  {
    user: 1,

    product: 1,
  },

  {
    unique: true,
  }
);

export const Review = mongoose.model(
  "Review",
  reviewSchema
);

// ========================================
// PENDING REGISTRATION MODEL
// ========================================

const pendingRegistrationSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    // HASHED VERIFICATION OTP

    otp: {
      type: String,
      select: false,
    },

    otpExpiry: Date,

    otpSent: Date,

    attempts: {
      type: Number,
      default: 0,
    },

    // AUTOMATIC EXPIRATION

    expiresAt: {
      type: Date,
      required: true,

      index: {
        expires: 0,
      },
    },
  },

  {
    timestamps: true,
  }
);

// ========================================
// PENDING REGISTRATION EXPORT
// ========================================

export const PendingRegistration = mongoose.model(
  "PendingRegistration",
  pendingRegistrationSchema
);