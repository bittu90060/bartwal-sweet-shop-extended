import React, {
  useEffect,
  useState,
  useRef,
} from "react";

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
  useMapEvents,
} from "react-leaflet";

import {
  MapPin,
  LocateFixed,
  CheckCircle2,
} from "lucide-react";

import L from "leaflet";

import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

import {
  MAP_CONFIG,
} from "../constants/map";

import "leaflet/dist/leaflet.css";
import "./AddressMap.css";

// ========================================
// LEAFLET MARKER ICON
// ========================================

const deliveryIcon = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,

  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

// ========================================
// MAP CLICK HANDLER
// ========================================

function LocationMarker({
  value,
  onChange,
  disabled,
}) {
  useMapEvents({
    click(event) {
      if (disabled) return;

      const { lat, lng } = event.latlng;

      onChange({
        lat,
        lng,
      });
    },
  });

  if (!value) return null;

  return (
    <Marker
      position={[value.lat, value.lng]}
      icon={deliveryIcon}
      draggable={!disabled}
      title="Delivery location"
      alt="Selected delivery location"
      eventHandlers={{
        dragend(event) {
          if (disabled) return;

          const { lat, lng } =
            event.target.getLatLng();

          onChange({
            lat,
            lng,
          });
        },
      }}
    >
      <Popup>
        Your selected delivery location
      </Popup>
    </Marker>
  );
}

// ========================================
// CHANGE MAP CENTER
// ========================================

function RecenterMap({ value }) {
  const map = useMap();

  useEffect(() => {
    if (!value) return;

    map.setView(
      [value.lat, value.lng],
      Math.max(
        map.getZoom(),
        MAP_CONFIG.SELECTED_ZOOM
      ),
      {
        animate: false,
      }
    );
  }, [value, map]);

  return null;
}

// ========================================
// ADDRESS MAP COMPONENT
// ========================================

export default function AddressMap({
  value = null,
  onChange,
  disabled = false,
}) {
  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const mounted = useRef(false);
  const requestId = useRef(0);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
      requestId.current += 1;
    };
  }, []);

  useEffect(() => {
    if (disabled) {
      requestId.current += 1;
      setLoading(false);
    }
  }, [disabled]);

  // ========================================
  // USE CURRENT LOCATION
  // ========================================

  function getCurrentLocation() {
    if (loading || disabled) return;

    setError("");

    if (!navigator.geolocation) {
      setError(
        "Location is not supported by your browser."
      );

      return;
    }

    const id = ++requestId.current;

    setLoading(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (
          !mounted.current ||
          id !== requestId.current
        ) {
          return;
        }

        const {
          latitude,
          longitude,
        } = position.coords;

        onChange({
          lat: latitude,
          lng: longitude,
        });

        setLoading(false);
      },

      (locationError) => {
        if (
          !mounted.current ||
          id !== requestId.current
        ) {
          return;
        }

        setLoading(false);

        switch (locationError.code) {
          case 1:
            setError(
              "Location permission denied. Select your address manually on the map."
            );
            break;

          case 2:
            setError(
              "Unable to determine your location."
            );
            break;

          case 3:
            setError(
              "Location request timed out. Please try again."
            );
            break;

          default:
            setError(
              "Unable to access your location."
            );
        }
      },

      {
        enableHighAccuracy: true,

        timeout:
          MAP_CONFIG.LOCATION_TIMEOUT,

        maximumAge: 0,
      }
    );
  }

  // ========================================
  // MANUALLY SELECT LOCATION
  // ========================================

  function selectLocation(location) {
    requestId.current += 1;

    setLoading(false);
    setError("");

    onChange(location);
  }

  // ========================================
  // MAP UI
  // ========================================

  return (
    <section className="address-map-section">

      <div className="address-map-heading">
        <MapPin size={23} />

        <div>
          <h3>Select Delivery Location</h3>

          <p>
            Click on the map or drag the marker
            to select your delivery address.
          </p>
        </div>
      </div>

      {/* Use My Location */}

      <button
        type="button"
        className="map-location-btn"
        disabled={loading || disabled}
        onClick={getCurrentLocation}
      >
        <LocateFixed size={19} />

        {loading
          ? "Finding your location..."
          : "Use My Location"}
      </button>

      {/* Leaflet Map */}

      <div className="address-map-wrapper">
        <MapContainer
          center={MAP_CONFIG.DEFAULT_CENTER}
          zoom={MAP_CONFIG.DEFAULT_ZOOM}
          scrollWheelZoom={false}
          className="delivery-map"
          attributionControl={true}
        >
          <TileLayer
            url={MAP_CONFIG.TILE_URL}
            attribution={MAP_CONFIG.ATTRIBUTION}
            maxZoom={19}
          />

          <LocationMarker
            value={value}
            onChange={selectLocation}
            disabled={disabled}
          />

          <RecenterMap value={value} />

        </MapContainer>
      </div>

      {/* Selected Location */}

      {value ? (
        <div
          className="map-selected-location"
          role="status"
        >
          <CheckCircle2 size={21} />

          <div>
            <strong>
              Delivery location selected
            </strong>

            <p>
              Latitude: {value.lat.toFixed(6)}
            </p>

            <p>
              Longitude: {value.lng.toFixed(6)}
            </p>
          </div>
        </div>
      ) : (
        <p className="map-location-hint">
          Please select your location on the map.
        </p>
      )}

      {/* Error Message */}

      {error && (
        <div
          className="map-error"
          role="alert"
        >
          {error}
        </div>
      )}

    </section>
  );
}