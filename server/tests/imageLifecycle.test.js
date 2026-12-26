import test from "node:test";

import assert from "node:assert/strict";

import {
  createManagedPublicId,
  isManagedPublicId,
  isOldEnough,
} from "../src/services/imageLifecycle.js";

const prefix =
  "bartwal-sweet-shop/dev-managed-products";

process.env.CLOUDINARY_MANAGED_PREFIX =
  prefix;

// TEST 1

test(
  "Generated image IDs use managed prefix",

  () => {
    const id = createManagedPublicId();

    assert.ok(
      id.startsWith(prefix + "/")
    );

    assert.equal(
      isManagedPublicId(id),
      true
    );
  }
);

// TEST 2

test(
  "Every generated image ID is unique",

  () => {
    const first = createManagedPublicId();

    const second = createManagedPublicId();

    assert.notEqual(
      first,
      second
    );
  }
);

// TEST 3

test(
  "Existing legacy images are protected",

  () => {
    assert.equal(
      isManagedPublicId(
        "bartwal-sweet-shop/products/sample"
      ),

      false
    );
  }
);

// TEST 4

test(
  "Other Cloudinary folders are protected",

  () => {
    assert.equal(
      isManagedPublicId(
        "other-project/image"
      ),

      false
    );
  }
);

// TEST 5

test(
  "Invalid image IDs are rejected",

  () => {
    assert.equal(
      isManagedPublicId(
        prefix + "/invalid-id"
      ),

      false
    );
  }
);

// TEST 6

test(
  "Recent images are protected",

  () => {
    const createdAt = new Date(
      Date.now() - 60 * 60 * 1000
    );

    assert.equal(
      isOldEnough(createdAt),

      false
    );
  }
);

// TEST 7

test(
  "Images older than seven days pass age check",

  () => {
    const createdAt = new Date(
      Date.now() -
        8 * 24 * 60 * 60 * 1000
    );

    assert.equal(
      isOldEnough(createdAt),

      true
    );
  }
);

// TEST 8

test(
  "Missing and invalid dates are protected",

  () => {
    assert.equal(
      isOldEnough(null),
      false
    );

    assert.equal(
      isOldEnough("invalid-date"),
      false
    );
  }
);