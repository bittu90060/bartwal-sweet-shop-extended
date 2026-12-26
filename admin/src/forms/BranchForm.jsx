import React from "react";

import BranchMap from "../components/BranchMap";

import {
  BRANCH_MAP,
} from "../constants/map";

import "./BranchForm.css";

// ========================================
// BRANCH FORM
// ========================================

export default function BranchForm({
  data,
  D,
  fields,
  disabled = false,
}) {
  const {
    field,
    arrayField,
    checkbox,
  } = fields;

  // ========================================
  // EXISTING COORDINATES
  // ========================================

  const coordinates =
    data.location?.coordinates || [];

  const longitude = coordinates[0];

  const latitude = coordinates[1];

  const location =
    longitude !== "" &&
    latitude !== "" &&
    longitude != null &&
    latitude != null &&
    Number.isFinite(Number(longitude)) &&
    Number.isFinite(Number(latitude))

      ? {
          lat: Number(latitude),
          lng: Number(longitude),
        }

      : null;

  // ========================================
  // UPDATE MANUAL COORDINATES
  // ========================================

  function updateCoordinate(index, value) {
    if (disabled) return;

    D((prev) => {
      const coordinates = [
        ...(
          prev.location?.coordinates ||
          ["", ""]
        ),
      ];

      coordinates[index] =
        value === ""
          ? ""
          : Number(value);

      return {
        ...prev,

        location: {
          type: "Point",

          coordinates,
        },
      };
    });
  }

  // ========================================
  // UPDATE LOCATION FROM MAP
  // ========================================

  function updateLocation(position) {
    if (disabled) return;

    D((prev) => ({
      ...prev,

      location: {
        type: "Point",

        coordinates: [
          position.lng,
          position.lat,
        ],
      },
    }));
  }

  // ========================================
  // UPDATE DELIVERY RADIUS
  // ========================================

  function updateRadius(value) {
    if (disabled) return;

    D((prev) => ({
      ...prev,

      deliveryRadiusKm:
        value === ""
          ? ""
          : Number(value),
    }));
  }

  // ========================================
  // FORM UI
  // ========================================

  return (
    <div className="edit-grid branches-fields">

      {/* Branch Name */}

      {field(
        "Branch Name",
        "name"
      )}

      {/* Delivery Radius */}

      <label className="edit-field">

        <span>
          Delivery Radius (KM) *
        </span>

        <input
          type="number"
          required
          min={BRANCH_MAP.MIN_RADIUS_KM}
          step="0.1"
          value={data.deliveryRadiusKm ?? ""}
          disabled={disabled}
          onChange={(e) =>
            updateRadius(
              e.target.value
            )
          }
        />

      </label>

      {/* Branch Location Map */}

      <div className="full-width">

        <BranchMap
          value={location}
          radiusKm={data.deliveryRadiusKm}
          onChange={updateLocation}
          disabled={disabled}
        />

      </div>

      {/* Manual Latitude */}

      <label className="edit-field">

        <span>Latitude *</span>

        <input
          required
          type="number"
          step="any"
          min={BRANCH_MAP.MIN_LATITUDE}
          max={BRANCH_MAP.MAX_LATITUDE}
          value={latitude ?? ""}
          disabled={disabled}
          onChange={(e) =>
            updateCoordinate(
              1,
              e.target.value
            )
          }
        />

      </label>

      {/* Manual Longitude */}

      <label className="edit-field">

        <span>Longitude *</span>

        <input
          required
          type="number"
          step="any"
          min={BRANCH_MAP.MIN_LONGITUDE}
          max={BRANCH_MAP.MAX_LONGITUDE}
          value={longitude ?? ""}
          disabled={disabled}
          onChange={(e) =>
            updateCoordinate(
              0,
              e.target.value
            )
          }
        />

      </label>

      {/* Delivery PIN Codes */}

      {arrayField(
        "Delivery PIN Codes (Optional)",

        "deliveryPincodes",

        "Enter PIN codes"
      )}

      {/* Active Status */}

      {checkbox(
        "Branch Active",
        "active"
      )}

    </div>
  );
}