import test from "node:test";
import assert from "node:assert/strict";

import {
  readFileSync,
  existsSync,
} from "node:fs";

import { spawnSync } from "node:child_process";

import { fileURLToPath } from "node:url";

import path from "node:path";

// ========================================
// ROUTES DIRECTORY
// ========================================

const directory = fileURLToPath(
  new URL(
    "../src/routes/",
    import.meta.url
  )
);

// ========================================
// EXPECTED API ROUTES
// ========================================

const manifest = {
  // ========================================
  // AUTHENTICATION
  // ========================================

  "auth.js": [
    "post /auth/register",
    "post /auth/resend",
    "post /auth/verify",
    "post /auth/login",
    "post /auth/refresh",
    "post /auth/logout",
    "post /auth/logout-all",
    "post /auth/forgot",
    "post /auth/reset",

    // Task 1 — Google Login

    "post /auth/google",

    // Task 2 — Change Password

    "post /auth/change-password",
  ],

  // ========================================
  // CATEGORIES
  // ========================================

  "categories.js": [
    "get /categories",
  ],

  // ========================================
  // BRANCHES
  // ========================================

  "branches.js": [
    "get /branches",
  ],

  // ========================================
  // PRODUCTS
  // ========================================

  "products.js": [
    "get /products",
    "get /products/:slug",
  ],

  // ========================================
  // POLICY PAGES
  // ========================================

  "pages.js": [
    "get /pages/:slug",
  ],

  // ========================================
  // DELIVERY QUOTE
  // ========================================

  "quote.js": [
    "post /quote",
  ],

  // ========================================
  // CUSTOMER ORDERS
  // ========================================

  "orders.js": [
    "post /orders",
    "post /orders/:id/verify",
    "get /orders",

    // Task 4 — Single Order

    "get /orders/:id",
  ],

  // ========================================
  // REVIEWS
  // ========================================

  "reviews.js": [
    "get /products/:id/reviews",
    "post /products/:id/reviews",
  ],

  // ========================================
  // ADMIN ROUTES
  // ========================================

  "admin.js": [
    "get /admin/",

    "get /admin/dashboard",

    "post /admin/",

    "put /admin/",

    "get /admin/orders",

    "patch /admin/orders/:id",

    "get /admin/users",

    "patch /admin/users/:id/role",

    "delete /admin/:resource/:id",

    // Task 7.6.2 — Payment Reconciliation

    "get /admin/reconciliation",
  ],

  // ========================================
  // CLOUDINARY IMAGE UPLOAD
  // ========================================

  "imageUpload.js": [
    "post /admin/upload-image",
  ],
};

// ========================================
// ALL ROUTE FILES
// ========================================

const files = [
  "shop.js",

  "authAccess.js",

  "routeUtils.js",

  ...Object.keys(manifest),
];

// ========================================
// READ FILE
// ========================================

const read = (name) =>
  readFileSync(
    path.join(directory, name),
    "utf8"
  );

// ========================================
// TEST SYNTAX AND INTERNAL IMPORTS
// ========================================

for (const file of files) {
  test(
    file + ": syntax and internal route imports",

    () => {
      const filename = path.join(
        directory,
        file
      );

      assert.ok(
        existsSync(filename),

        "Missing " + file
      );

      // JavaScript syntax validation

      const result = spawnSync(
        process.execPath,

        [
          "--check",
          filename,
        ],

        {
          encoding: "utf8",
        }
      );

      assert.equal(
        result.status,

        0,

        result.stderr ||
          result.error?.message
      );

      // Internal import validation

      const source = read(file);

      for (
        const match of source.matchAll(
          /from\s+["'](\.\.?\/[^"']+)["']/g
        )
      ) {
        assert.ok(
          existsSync(
            path.resolve(
              directory,
              match[1]
            )
          ),

          "Missing import " + match[1]
        );
      }
    }
  );
}

// ========================================
// TEST API ROUTE DECLARATIONS
// ========================================

for (
  const [file, expected] of
    Object.entries(manifest)
) {
  test(
    file + ": route declarations",

    () => {
      const source = read(file);

      const actual = Array.from(
        source.matchAll(
          /\br\.(get|post|put|patch|delete)\(\s*["']([^"']+)["']/g
        ),

        (match) =>
          match[1] + " " + match[2]
      );

      assert.deepEqual(
        actual.sort(),

        [...expected].sort()
      );
    }
  );
}

// ========================================
// TEST SHOP ROUTER
// ========================================

test(
  "shop.js mounts all 10 subrouters",

  () => {
    const source = read("shop.js");

    for (
      const file of Object.keys(manifest)
    ) {
      const name =
        file.slice(0, -3) + "Routes";

      // Check router import

      assert.ok(
        source.includes(
          'import ' +
            name +
            ' from "./' +
            file +
            '"'
        ),

        `Missing router import: ${name}`
      );

      // Check router mounting

      assert.ok(
        source.includes(
          "r.use(" + name + ")"
        ),

        `Router not mounted: ${name}`
      );
    }
  }
);

// ========================================
// TEST ADMIN RESOURCES
// ========================================

test(
  "admin router declares all five resource names",

  () => {
    const source = read("admin.js");

    const resources = [
      "categories",

      "branches",

      "products",

      "inventory",

      "pages",
    ];

    for (const name of resources) {
      assert.match(
        source,

        new RegExp(
          "\\b" + name + "\\s*:"
        )
      );
    }
  }
);

// ========================================
// TEST AUTHORIZATION HELPERS
// ========================================

test(
  "authAccess.js exports authorization helpers",

  () => {
    const source = read(
      "authAccess.js"
    );

    assert.match(
      source,

      /export\s*\{\s*secret,\s*protect,\s*staff,\s*admin\s*\}/
    );
  }
);