import "dotenv/config";

import { existsSync } from "node:fs";

import {
  getFirebaseAdminAuth,
} from "./src/config/firebase.js";

async function testFirebase() {
  try {
    console.log(
      "\n========== FIREBASE TEST =========="
    );

    console.log(
      "Project ID:",
      process.env.FIREBASE_PROJECT_ID ||
        "MISSING"
    );

    const credentials =
      process.env.GOOGLE_APPLICATION_CREDENTIALS;

    console.log(
      "Credentials configured:",
      Boolean(credentials)
    );

    console.log(
      "Credentials file exists:",
      Boolean(
        credentials &&
        existsSync(credentials)
      )
    );

    const auth = getFirebaseAdminAuth();

    await auth.listUsers(1);

    console.log(
      "FIREBASE CONNECTION SUCCESSFUL"
    );

  } catch (error) {
    console.error(
      "FIREBASE CONNECTION FAILED"
    );

    console.error(
      "Error Name:",
      error.name
    );

    console.error(
      "Error Code:",
      error.code || "N/A"
    );

    console.error(
      "Error Message:",
      error.message
    );

    process.exitCode = 1;
  }

  console.log(
    "===================================\n"
  );
}

testFirebase();