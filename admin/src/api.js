
import axios from "axios";
import { configureStore, createSlice } from "@reduxjs/toolkit";

// ========================================
// AUTHENTICATION REDUX SLICE
// ========================================

const auth = createSlice({
  name: "auth",

  initialState: {
    user: null,
    accessToken: null,
  },

  reducers: {
    set: (s, a) =>
      a.payload || {
        user: null,
        accessToken: null,
      },
  },
});

// ========================================
// REDUX STORE
// ========================================

export const store = configureStore({
  reducer: {
    auth: auth.reducer,
  },
});

export const setAuth = (x) =>
  store.dispatch(auth.actions.set(x));

// ========================================
// AXIOS API CONFIGURATION
// ========================================

export const api = axios.create({
  baseURL: "/api/v1",
  withCredentials: true,
  timeout: 60000,
});

// ========================================
// REFRESH ACCESS TOKEN
// ========================================

let refreshing;

export function restore() {
  return (
    refreshing ||
    (refreshing = axios
      .post(
        "/api/v1/auth/refresh",
        {},
        {
          withCredentials: true,
          timeout: 30000,
        }
      )
      .then((r) => {
        setAuth(r.data.data);

        return r.data.data;
      })
      .catch((e) => {
        setAuth(null);

        throw e;
      })
      .finally(() => {
        refreshing = null;
      }))
  );
}

// ========================================
// REQUEST INTERCEPTOR
// ========================================

api.interceptors.request.use(
  (config) => {
    const token = store.getState().auth.accessToken;

    config.headers = axios.AxiosHeaders.from(
      config.headers
    );

    // Attach authentication token

    if (token) {
      config.headers.set(
        "Authorization",
        "Bearer " + token
      );
    } else {
      config.headers.delete("Authorization");
    }

    // Cloudinary image upload support

    if (
      typeof FormData !== "undefined" &&
      config.data instanceof FormData
    ) {
      // Browser automatically generates multipart boundary

      config.headers.delete("Content-Type");
    }

    return config;
  },

  (error) => Promise.reject(error)
);

// ========================================
// RESPONSE INTERCEPTOR
// ========================================

api.interceptors.response.use(
  (response) => {
    return response.data.data;
  },

  async (error) => {
    const config = error.config;

    // Refresh expired access token

    if (
      config &&
      error.response?.status === 401 &&
      !config._retry &&
      !config.url?.startsWith("/auth/")
    ) {
      config._retry = true;

      await restore();

      return api(config);
    }

    throw error;
  }
);

// ========================================
// ERROR MESSAGE HANDLER
// ========================================

export const errorText = (error) => {
  if (error?.code === "ECONNABORTED") {
    return "Request timed out. Please try again.";
  }

  if (error?.code === "ERR_NETWORK") {
    return "Unable to connect to server. Please check your connection.";
  }

  return (
    error?.response?.data?.message ||
    error?.response?.data?.error?.message ||
    error?.message ||
    "Something went wrong. Please try again."
  );
};
