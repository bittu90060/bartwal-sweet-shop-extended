
import dotenv from "dotenv";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import {
  User,
  Category,
  Branch,
  Product,
  Inventory,
  Order,
  Page,
} from "../models/index.js";

import {
  ROLES,
  STATUS,
} from "../constants/index.js";

// ========================================
// LOAD TEST ENVIRONMENT ONLY
// ========================================

const config = dotenv.config({
  path: new URL("../../.env.test", import.meta.url),
  override: true,
});

const settings = config.parsed || {};

const DB_NAME = "bartwal_integration_test";

// ========================================
// VALIDATE TEST ENVIRONMENT
// ========================================

function validateEnvironment() {
  if (config.error) {
    throw new Error("Unable to load .env.test");
  }

  if (settings.NODE_ENV !== "test") {
    throw new Error("NODE_ENV must be test");
  }

  if (!settings.MONGODB_URI) {
    throw new Error("Test MONGODB_URI is required");
  }

  const required = [
    "TEST_ADMIN_EMAIL",
    "TEST_ADMIN_PASSWORD",
    "TEST_CUSTOMER_EMAIL",
    "TEST_CUSTOMER_PASSWORD",
    "TEST_MANAGER_EMAIL",
    "TEST_MANAGER_PASSWORD",
  ];

  for (const key of required) {
    if (!settings[key]?.trim()) {
      throw new Error(`${key} is required`);
    }
  }

  const emails = [
    settings.TEST_ADMIN_EMAIL,
    settings.TEST_CUSTOMER_EMAIL,
    settings.TEST_MANAGER_EMAIL,
  ].map((email) => email.trim().toLowerCase());

  if (new Set(emails).size !== 3) {
    throw new Error("Test emails must be different");
  }

  for (const key of [
    "TEST_ADMIN_PASSWORD",
    "TEST_CUSTOMER_PASSWORD",
    "TEST_MANAGER_PASSWORD",
  ]) {
    if (
      settings[key].length < 12 ||
      Buffer.byteLength(settings[key], "utf8") > 72
    ) {
      throw new Error(`${key} has invalid length`);
    }
  }
}

// ========================================
// CREATE TEST USER
// ========================================

async function createUser({
  name,
  email,
  password,
  role,
  branch,
}) {
  const hashedPassword = await bcrypt.hash(password, 12);

  return User.findOneAndUpdate(
    {
      email: email.trim().toLowerCase(),
    },
    {
      $set: {
        name,
        password: hashedPassword,
        role,
        verified: true,
        ...(branch ? { branch } : {}),
      },
      ...(!branch ? { $unset: { branch: 1 } } : {}),
    },
    {
      upsert: true,
      returnDocument: "after",
      runValidators: true,
    }
  );
}

// ========================================
// MAIN TEST SEED
// ========================================

async function seedTestDatabase() {
  try {
    validateEnvironment();

    await mongoose.connect(settings.MONGODB_URI, {
      dbName: DB_NAME,
      serverSelectionTimeoutMS: 15000,
    });

    if (mongoose.connection.name !== DB_NAME) {
      throw new Error("Unsafe database connection");
    }

    console.log("Connected to isolated test database");

    // ====================================
    // DATABASE INDEXES
    // ====================================

    await Promise.all([
      User.init(),
      Category.init(),
      Branch.init(),
      Product.init(),
      Inventory.init(),
      Order.init(),
      Page.init(),
    ]);

    // ====================================
    // CATEGORY
    // ====================================

    const category = await Category.findOneAndUpdate(
      { slug: "test-sweets" },
      {
        $set: {
          name: "Test Sweets",
          position: 1,
        },
      },
      {
        upsert: true,
        returnDocument: "after",
      }
    );

    // ====================================
    // BRANCHES
    // ====================================

    const branch1 = await Branch.findOneAndUpdate(
      { name: "Test Dehradun" },
      {
        $set: {
          location: {
            type: "Point",
            coordinates: [78.0322, 30.3165],
          },
          deliveryRadiusKm: 5,
          deliveryPincodes: ["248001"],
          active: true,
        },
      },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
      }
    );

    const branch2 = await Branch.findOneAndUpdate(
      { name: "Test Haridwar" },
      {
        $set: {
          location: {
            type: "Point",
            coordinates: [78.1642, 29.9457],
          },
          deliveryRadiusKm: 5,
          deliveryPincodes: ["249401"],
          active: true,
        },
      },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
      }
    );

    // ====================================
    // PRODUCT
    // ====================================

    const product = await Product.findOneAndUpdate(
      { slug: "test-besan-laddu" },
      {
        $set: {
          name: "Test Besan Laddu",
          category: category._id,
          ingredients: ["gram flour", "ghee", "sugar"],
          allergens: ["milk"],
          origin: "Uttarakhand",
          shelfLife: "7 days",
          veg: true,
          sugarFree: false,
          variants: [
            {
              sku: "test-laddu-250",
              weight: "250g",
              price: 150,
            },
            {
              sku: "test-laddu-500",
              weight: "500g",
              price: 300,
            },
          ],
        },
      },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
      }
    );

    // ====================================
    // INVENTORY
    // ====================================

    for (const branch of [branch1, branch2]) {
      for (const variant of product.variants) {
        await Inventory.findOneAndUpdate(
          {
            branch: branch._id,
            product: product._id,
            sku: variant.sku,
          },
          {
            $set: {
              stock: 100,
            },
          },
          {
            upsert: true,
            returnDocument: "after",
            runValidators: true,
          }
        );
      }
    }

    // ====================================
    // ADMIN ACCOUNT
    // ====================================

    await createUser({
      name: "Test Administrator",
      email: settings.TEST_ADMIN_EMAIL,
      password: settings.TEST_ADMIN_PASSWORD,
      role: ROLES.ADMIN,
    });

    // ====================================
    // CUSTOMER ACCOUNT
    // ====================================

    const customer = await createUser({
      name: "Test Customer",
      email: settings.TEST_CUSTOMER_EMAIL,
      password: settings.TEST_CUSTOMER_PASSWORD,
      role: ROLES.CUSTOMER,
    });

    // ====================================
    // BRANCH MANAGER ACCOUNT
    // ====================================

    await createUser({
      name: "Test Branch Manager",
      email: settings.TEST_MANAGER_EMAIL,
      password: settings.TEST_MANAGER_PASSWORD,
      role: ROLES.MANAGER,
      branch: branch1._id,
    });

    // ====================================
    // SAMPLE ORDERS
    // ====================================

    for (const [index, branch] of [
      branch1,
      branch2,
    ].entries()) {
      await Order.findOneAndUpdate(
        {
          razorpayOrder: `order_test_fixture_${index}`,
        },
        {
          $set: {
            user: customer._id,
            branch: branch._id,

            items: [
              {
                product: product._id,
                name: product.name,
                sku: "test-laddu-250",
                weight: "250g",
                qty: 2,
                price: 150,
              },
            ],

            total: 300,

            status: STATUS.PENDING,

            address: {
              name: "Test Customer",
              city: branch.name,
            },

            deliveryEstimate: {
              estimatedMinutes: 30,
              branchName: branch.name,
              distanceKm: 1,
            },

            statusHistory: [
              {
                status: STATUS.PENDING,
                at: new Date(),
              },
            ],
          },
        },
        {
          upsert: true,
          returnDocument: "after",
          runValidators: true,
        }
      );
    }

    // ====================================
    // PRIVACY PAGE
    // ====================================

    await Page.findOneAndUpdate(
      { slug: "privacy" },
      {
        $set: {
          title: "Test Privacy Policy",
          content: "Integration testing content only.",
        },
      },
      {
        upsert: true,
        returnDocument: "after",
      }
    );

    // ====================================
    // SUCCESS REPORT
    // ====================================

    console.log("--------------------------------");
    console.log("TEST DATABASE SEED COMPLETED");
    console.log("--------------------------------");
    console.log("Database:", DB_NAME);
    console.log("Categories: 1");
    console.log("Branches: 2");
    console.log("Products: 1");
    console.log("Inventory records: 4");
    console.log("Admin accounts: 1");
    console.log("Customer accounts: 1");
    console.log("Manager accounts: 1");
    console.log("Sample orders: 2");
    console.log("Privacy pages: 1");
    console.log("--------------------------------");

  } catch (error) {
    console.error("Test seed failed:", error.name);

    if (error.name === "Error") {
      console.error(error.message);
    }

    if (error.code) {
      console.error("Error code:", error.code);
    }

    process.exitCode = 1;

  } finally {
    await mongoose.disconnect();
    console.log("MongoDB disconnected");
  }
}

seedTestDatabase();
