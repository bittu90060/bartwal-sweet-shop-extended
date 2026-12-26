import "dotenv/config";

import mongoose from "mongoose";

import { createInterface } from "node:readline/promises";

import { stdin, stdout } from "node:process";

import cloudinary from "../src/config/cloudinary.js";

import {
  Product,
  Order,
  Page,
} from "../src/models/index.js";

import {
  getManagedPrefix,
  isManagedPublicId,
  isOldEnough,
} from "../src/services/imageLifecycle.js";

// ========================================
// CONFIGURATION
// ========================================

const apply = process.argv.includes("--apply");

const MAX_DELETE_PER_RUN = 25;

// ========================================
// CHECK DATABASE REFERENCES
// ========================================

async function imageInUse(publicId) {
  // The final part is a validated UUID.

  const imageId = publicId.split("/").pop();

  const match = new RegExp(imageId, "i");

  const [
    product,
    order,
    page,
  ] = await Promise.all([

    // Product image

    Product.exists({
      image: match,
    }),

    // Historical order image references

    Order.exists({
      $or: [
        { "items.image": match },
        { "items.imageUrl": match },
        { "items.imagePublicId": match },
      ],
    }),

    // CMS page image references

    Page.exists({
      content: match,
    }),
  ]);

  return Boolean(
    product || order || page
  );
}

// ========================================
// GET CLOUDINARY MANAGED IMAGES
// ========================================

async function getManagedImages(prefix) {
  const images = [];

  const seenCursors = new Set();

  let cursor;

  do {
    const options = {
      resource_type: "image",

      type: "upload",

      prefix: prefix + "/",

      max_results: 100,
    };

    if (cursor) {
      options.next_cursor = cursor;
    }

    const response =
      await cloudinary.api.resources(
        options
      );

    if (
      !Array.isArray(response.resources)
    ) {
      throw new Error(
        "Invalid Cloudinary resource response"
      );
    }

    images.push(
      ...response.resources
    );

    cursor = response.next_cursor;

    if (cursor) {
      if (seenCursors.has(cursor)) {
        throw new Error(
          "Cloudinary pagination repeated a cursor"
        );
      }

      seenCursors.add(cursor);
    }

  } while (cursor);

  return images;
}

// ========================================
// CLEANUP PROCESS
// ========================================

async function cleanupImages() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error(
      "MONGODB_URI is missing"
    );
  }

  const prefix = getManagedPrefix();

  const cloudName =
    cloudinary.config().cloud_name;

  if (!cloudName) {
    throw new Error(
      "Cloudinary is not configured"
    );
  }

  await mongoose.connect(uri);

  const databaseName =
    mongoose.connection.name;

  console.log(
    "\n========== IMAGE CLEANUP =========="
  );

  console.log(
    "Database:",
    databaseName
  );

  console.log(
    "Cloudinary cloud:",
    cloudName
  );

  console.log(
    "Managed prefix:",
    prefix
  );

  console.log(
    "Mode:",
    apply ? "DELETE" : "PREVIEW ONLY"
  );

  // ====================================
  // SCAN IMAGES
  // ====================================

  const images = await getManagedImages(
    prefix
  );

  const candidates = [];

  let protectedImages = 0;

  let recentImages = 0;

  let ignoredImages = 0;

  for (const image of images) {
    const publicId = image.public_id;

    // Never modify images outside the
    // designated managed namespace.

    if (
      !isManagedPublicId(
        publicId,
        prefix
      )
    ) {
      ignoredImages++;

      continue;
    }

    // Protect recently uploaded images.

    if (
      !isOldEnough(image.created_at)
    ) {
      recentImages++;

      continue;
    }

    // Keep referenced images.

    if (
      await imageInUse(publicId)
    ) {
      protectedImages++;

      continue;
    }

    candidates.push(image);
  }

  // ====================================
  // DISPLAY REPORT
  // ====================================

  console.log("\nCleanup report:");

  console.table({
    totalImages: images.length,

    protectedImages,

    recentImages,

    ignoredImages,

    unusedImages: candidates.length,
  });

  for (const image of candidates) {
    console.log(
      "Unused candidate:",
      image.public_id
    );
  }

  // Dry-run by default.

  if (!apply) {
    console.log(
      "\nPreview finished. No images deleted."
    );

    return;
  }

  if (!candidates.length) {
    console.log(
      "\nNo images require cleanup."
    );

    return;
  }

  // ====================================
  // CONFIRM DELETION
  // ====================================

  const readline = createInterface({
    input: stdin,
    output: stdout,
  });

  const confirmation =
    `DELETE ${databaseName}/${prefix}`;

  let answer;

  try {
    console.log(
      "\nStop all applications that can write to this database before continuing."
    );

    console.log(
      "Review the candidates and confirm that they are backed up and not used elsewhere."
    );

    answer = await readline.question(
      `Type "${confirmation}" to continue: `
    );

  } finally {
    readline.close();
  }

  if (answer !== confirmation) {
    console.log(
      "Deletion cancelled."
    );

    return;
  }

  // ====================================
  // DELETE UNUSED IMAGES
  // ====================================

  let deleted = 0;

  let failed = 0;

  let skipped = 0;

  const batch = candidates.slice(
    0,
    MAX_DELETE_PER_RUN
  );

  for (const image of batch) {
    const publicId =
      image.public_id;

    try {
      // Verify all conditions again
      // immediately before deletion.

      if (
        !isManagedPublicId(
          publicId,
          prefix
        ) ||
        !isOldEnough(
          image.created_at
        ) ||
        await imageInUse(publicId)
      ) {
        skipped++;

        console.log(
          "Protected:",
          publicId
        );

        continue;
      }

      const result =
        await cloudinary.uploader.destroy(
          publicId,

          {
            resource_type: "image",

            type: "upload",

            invalidate: true,
          }
        );

      if (result.result === "ok") {
        deleted++;

        console.log(
          "Deleted:",
          publicId
        );

      } else if (
        result.result === "not found"
      ) {
        skipped++;

        console.log(
          "Already removed:",
          publicId
        );

      } else {
        failed++;

        console.error(
          "Unexpected deletion result:",
          publicId
        );
      }

    } catch (error) {
      failed++;

      console.error(
        "Cleanup error:",
        publicId,
        error?.http_code ||
          error?.name
      );
    }
  }

  console.log(
    "\n========== CLEANUP RESULT =========="
  );

  console.table({
    candidates: candidates.length,

    deleted,

    skipped,

    failed,

    remaining:
      candidates.length - batch.length,
  });

  if (failed > 0) {
    process.exitCode = 1;
  }
}

// ========================================
// EXECUTE SCRIPT
// ========================================

try {
  await cleanupImages();

} catch (error) {
  console.error(
    "Image cleanup failed:",
    error.name
  );

  process.exitCode = 1;

} finally {
  await mongoose.disconnect();
}