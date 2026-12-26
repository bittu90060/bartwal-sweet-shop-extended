import {
  Branch,
} from "../models/index.js";

import {
  DELIVERY,
} from "../constants/delivery.js";

import {
  fail,
} from "../routes/routeUtils.js";

// ========================================
// VALIDATE GEOJSON POINT
// ========================================

export function validateLocation(location) {
  if (
    !location ||
    location.type !== "Point" ||
    !Array.isArray(location.coordinates) ||
    location.coordinates.length !== 2
  ) {
    throw fail(
      400,
      "Please select a valid delivery location"
    );
  }

  const [longitude, latitude] =
    location.coordinates;

  if (
    !Number.isFinite(latitude) ||

    !Number.isFinite(longitude) ||

    latitude < DELIVERY.MIN_LATITUDE ||

    latitude > DELIVERY.MAX_LATITUDE ||

    longitude < DELIVERY.MIN_LONGITUDE ||

    longitude > DELIVERY.MAX_LONGITUDE
  ) {
    throw fail(
      400,
      "Invalid delivery coordinates"
    );
  }

  return {
    type: "Point",

    coordinates: [
      longitude,
      latitude,
    ],
  };
}

// ========================================
// FIND NEAREST DELIVERY BRANCH
// ========================================

export async function findNearestBranch(
  location
) {
  const point =
    validateLocation(location);

  const branches = await Branch.aggregate([
    {
      $geoNear: {
        near: point,

        key: "location",

        distanceField: "distanceMeters",

        spherical: true,

        query: {
          active: true,

          deliveryRadiusKm: {
            $type: "number",
            $gt: 0,
          },
        },
      },
    },

    // Check every branch's own delivery radius

    {
      $match: {
        $expr: {
          $lte: [
            "$distanceMeters",

            {
              $multiply: [
                "$deliveryRadiusKm",
                DELIVERY.METERS_PER_KM,
              ],
            },
          ],
        },
      },
    },

    // Keep nearest eligible branch

    {
      $limit: 1,
    },

    {
      $project: {
        name: 1,

        location: 1,

        deliveryRadiusKm: 1,

        distanceMeters: 1,
      },
    },
  ]);

  const branch = branches[0];

  if (!branch) {
    throw fail(
      400,
      "Delivery is not available at your selected location"
    );
  }

  return {
    ...branch,

    distanceKm: Number(
      (
        branch.distanceMeters /
        DELIVERY.METERS_PER_KM
      ).toFixed(2)
    ),
  };
}