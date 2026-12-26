import React, {
  useEffect,
} from "react";

import {
  MapContainer,
  TileLayer,
  Marker,
  Circle,
  useMap,
  useMapEvents,
} from "react-leaflet";

import L from "leaflet";

import markerIcon from
  "leaflet/dist/images/marker-icon.png";

import markerRetinaIcon from
  "leaflet/dist/images/marker-icon-2x.png";

import markerShadow from
  "leaflet/dist/images/marker-shadow.png";

import {
  BRANCH_MAP,
} from "../constants/map";

import "leaflet/dist/leaflet.css";

import "./BranchMap.css";

// ========================================
// MARKER CONFIGURATION
// ========================================

const branchIcon = L.icon({
  iconUrl: markerIcon,

  iconRetinaUrl: markerRetinaIcon,

  shadowUrl: markerShadow,

  iconSize: [25, 41],

  iconAnchor: [12, 41],

  shadowSize: [41, 41],
});

// ========================================
// VALIDATE COORDINATES
// ========================================

function validLocation(location) {
  if (!location) return false;

  const { lat, lng } = location;

  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&

    lat >= BRANCH_MAP.MIN_LATITUDE &&
    lat <= BRANCH_MAP.MAX_LATITUDE &&

    lng >= BRANCH_MAP.MIN_LONGITUDE &&
    lng <= BRANCH_MAP.MAX_LONGITUDE
  );
}

// ========================================
// MAP CLICK EVENTS
// ========================================

function MapClick({
  onChange,
  disabled,
}) {
  useMapEvents({
    click(e) {
      if (disabled) return;

      onChange({
        lat: Number(
          e.latlng.lat.toFixed(6)
        ),

        lng: Number(
          e.latlng.lng.toFixed(6)
        ),
      });
    },
  });

  return null;
}

// ========================================
// UPDATE MAP SIZE AND CENTER
// ========================================

function MapSync({ location }) {
  const map = useMap();

  useEffect(() => {
    const frame = requestAnimationFrame(
      () => map.invalidateSize()
    );

    const observer = new ResizeObserver(
      () => map.invalidateSize()
    );

    observer.observe(
      map.getContainer()
    );

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [map]);

  useEffect(() => {
    if (validLocation(location)) {
      map.panTo([
        location.lat,
        location.lng,
      ]);
    }
  }, [
    map,
    location?.lat,
    location?.lng,
  ]);

  return null;
}

// ========================================
// BRANCH MAP COMPONENT
// ========================================

export default function BranchMap({
  value = null,

  radiusKm,

  onChange,

  disabled = false,
}) {
  const selected = validLocation(value);

  const center = selected
    ? [
        value.lat,
        value.lng,
      ]
    : BRANCH_MAP.DEFAULT_CENTER;

  const radius =
    Number(radiusKm);

  const validRadius =
    Number.isFinite(radius) &&
    radius >= BRANCH_MAP.MIN_RADIUS_KM;

  // ========================================
  // MARKER DRAG
  // ========================================

  function handleDragEnd(event) {
    if (disabled) return;

    const position =
      event.target.getLatLng();

    onChange({
      lat: Number(
        position.lat.toFixed(6)
      ),

      lng: Number(
        position.lng.toFixed(6)
      ),
    });
  }

  return (
    <section className="branch-map-wrapper">

      <div className="branch-map-heading">

        <h3>Branch Location</h3>

        <p>
          Click the map or drag the marker
          to select the exact shop location.
        </p>

      </div>

      <MapContainer
        center={center}
        zoom={BRANCH_MAP.DEFAULT_ZOOM}
        scrollWheelZoom={false}
        className="admin-branch-map"
      >

        {/* OpenStreetMap Layer */}

        <TileLayer
          url={BRANCH_MAP.TILE_URL}
          attribution={BRANCH_MAP.ATTRIBUTION}
        />

        {/* Map Click Handler */}

        <MapClick
          onChange={onChange}
          disabled={disabled}
        />

        <MapSync
          location={value}
        />

        {/* Selected Branch Marker */}

        {selected && (
          <Marker
            position={center}
            icon={branchIcon}
            draggable={!disabled}
            eventHandlers={{
              dragend: handleDragEnd,
            }}
          />
        )}

        {/* Delivery Radius Circle */}

        {selected && validRadius && (
          <Circle
            center={center}
            radius={
              radius *
              BRANCH_MAP.METERS_PER_KM
            }
            interactive={false}
            pathOptions={{
              color:
                BRANCH_MAP.CIRCLE_COLOR,

              fillColor:
                BRANCH_MAP.CIRCLE_FILL,

              fillOpacity: 0.2,

              weight: 2,
            }}
          />
        )}

      </MapContainer>

      {/* Selected Location Details */}

      {selected ? (
        <div className="branch-map-info">

          <div>
            <span>Latitude</span>

            <strong>
              {value.lat.toFixed(6)}
            </strong>
          </div>

          <div>
            <span>Longitude</span>

            <strong>
              {value.lng.toFixed(6)}
            </strong>
          </div>

          <div>
            <span>Delivery Radius</span>

            <strong>
              {validRadius
                ? `${radius} km`
                : "Select radius"}
            </strong>
          </div>

        </div>
      ) : (
        <p className="branch-map-warning">
          Please select a branch location.
        </p>
      )}

      <small className="branch-map-hint">
        The circle shows the approximate
        straight-line delivery coverage area.
      </small>

    </section>
  );
}