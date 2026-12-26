import "dotenv/config";

import {
  initializeApp,
  getApps,
  applicationDefault,
} from "firebase-admin/app";

import { getAuth } from "firebase-admin/auth";

// ========================================
// FIREBASE ADMIN AUTH
// ========================================

export function getFirebaseAdminAuth() {
  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim();

  if (!projectId) {
    throw new Error(
      "FIREBASE_PROJECT_ID is missing"
    );
  }

  const appName = "bartwal-server";

  const existingApp = getApps().find(
    (app) => app.name === appName
  );

  const app =
    existingApp ||
    initializeApp(
      {
        credential: applicationDefault(),
        projectId,
      },
      appName
    );

  return getAuth(app);
}