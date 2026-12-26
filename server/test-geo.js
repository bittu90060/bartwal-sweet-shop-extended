import "dotenv/config";

import {
  connectDatabase,
  disconnectDatabase,
} from "./src/config/database.js";

import {
  Branch,
} from "./src/models/index.js";

async function testGeo() {
  try {
    await connectDatabase();

    console.log(
      "\n========== GEO TEST =========="
    );

    // Create geospatial index

    await Branch.collection.createIndex({
      location: "2dsphere",
    });

    console.log(
      "2dsphere index ready"
    );

    // Read active branches

    const branches = await Branch.find({
      active: true,
    })
      .select(
        "name location deliveryRadiusKm"
      )
      .lean();

    console.log(
      "Active branches:",
      branches.length
    );

    for (const branch of branches) {
      console.log({
        name: branch.name,

        coordinates:
          branch.location?.coordinates,

        deliveryRadiusKm:
          branch.deliveryRadiusKm,
      });
    }

    console.log(
      "GEO CONFIGURATION CHECK COMPLETE"
    );

  } catch (error) {
    console.error(
      "GEO TEST FAILED:",
      error.message
    );

    process.exitCode = 1;

  } finally {
    await disconnectDatabase();
  }
}

testGeo();