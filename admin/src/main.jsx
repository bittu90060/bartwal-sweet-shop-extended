import React from "react";

import { createRoot } from "react-dom/client";

import { Provider } from "react-redux";

import { store } from "./api";

import {
  ToastProvider,
  ErrorBoundary,
} from "./components/Feedback";

import App from "./App";

import "./style.css";

// ========================================
// ADMIN APPLICATION ROOT
// ========================================

createRoot(
  document.getElementById("root")
).render(
  <ErrorBoundary>

    <Provider store={store}>

      <ToastProvider>

        <App />

      </ToastProvider>

    </Provider>

  </ErrorBoundary>
);