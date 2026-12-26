export const MAP_CONFIG = Object.freeze({
  DEFAULT_CENTER: [30.3165, 78.0322],

  DEFAULT_ZOOM: 12,

  SELECTED_ZOOM: 16,

  LOCATION_TIMEOUT: 15000,

  TILE_URL:
    import.meta.env.VITE_MAP_TILE_URL ||
    "https://tile.openstreetmap.org/{z}/{x}/{y}.png",

  ATTRIBUTION:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
});