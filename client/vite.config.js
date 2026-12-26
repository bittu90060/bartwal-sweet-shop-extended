import { defineConfig } from "vite";

import react from "@vitejs/plugin-react";

import tailwind from "@tailwindcss/vite";

// ========================================
// CUSTOMER VITE CONFIGURATION
// ========================================

export default defineConfig({
  plugins: [
    react(),
    tailwind(),
  ],

  // LOCAL DEVELOPMENT SERVER

  server: {
    port: 5173,

    proxy: {
      "/api": "http://localhost:5000",
    },
  },

  // PRODUCTION BUILD

  build: {
    outDir: "dist",

    sourcemap: false,

    cssCodeSplit: true,

    minify: "esbuild",
  },
});