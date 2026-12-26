import crypto from "node:crypto";

export const CLEANUP_GRACE_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

// ========================================
// MANAGED IMAGE PREFIX
// ========================================

export function getManagedPrefix() {
  const prefix =
    process.env.CLOUDINARY_MANAGED_PREFIX?.trim();

  if (
    !prefix ||
    !/^bartwal-sweet-shop\/[a-z0-9-]+-managed-products$/.test(
      prefix
    )
  ) {
    throw new Error(
      "Invalid CLOUDINARY_MANAGED_PREFIX"
    );
  }

  return prefix;
}

// ========================================
// GENERATE UNIQUE PUBLIC ID
// ========================================

export function createManagedPublicId() {
  return (
    getManagedPrefix() +
    "/" +
    crypto.randomUUID()
  );
}

// ========================================
// VALIDATE MANAGED PUBLIC ID
// ========================================

export function isManagedPublicId(
  publicId,
  prefix = getManagedPrefix()
) {
  if (typeof publicId !== "string") {
    return false;
  }

  if (!publicId.startsWith(prefix + "/")) {
    return false;
  }

  const fileId = publicId.slice(
    prefix.length + 1
  );

  return /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
    fileId
  );
}

// ========================================
// CHECK IMAGE AGE
// ========================================

export function isOldEnough(
  createdAt,
  now = Date.now()
) {
  if (!createdAt) {
    return false;
  }

  const created = new Date(
    createdAt
  ).getTime();

  if (!Number.isFinite(created)) {
    return false;
  }

  return (
    now - created >=
    CLEANUP_GRACE_DAYS * DAY_MS
  );
}