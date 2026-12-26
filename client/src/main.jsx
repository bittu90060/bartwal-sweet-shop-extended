import React from "react";

import { createRoot } from "react-dom/client";

import { BrowserRouter } from "react-router-dom";

import { Provider } from "react-redux";

import { store } from "./api";

import {
  ToastProvider,
  ErrorBoundary,
} from "./components/Feedback";

import App from "./App";

import "./style.css";

// ========================================
// CUSTOMER APPLICATION ROOT
// ========================================

createRoot(
  document.getElementById("root")
).render(
  <ErrorBoundary>

    <Provider store={store}>

      <BrowserRouter>

        <ToastProvider>

          <App />

        </ToastProvider>

      </BrowserRouter>

    </Provider>

  </ErrorBoundary>
);