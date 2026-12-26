import axios from "axios";
import { configureStore, createSlice } from "@reduxjs/toolkit";
const auth = createSlice({
  name: "auth",
  initialState: { user: null, accessToken: null },
  reducers: { set: (s, a) => a.payload || { user: null, accessToken: null } },
});
export const store = configureStore({ reducer: { auth: auth.reducer } });
export const setAuth = (x) => store.dispatch(auth.actions.set(x));
export const api = axios.create({ baseURL: "/api/v1", withCredentials: true });
let refreshing;
export function restore() {
  return (
    refreshing ||
    (refreshing = axios
      .post("/api/v1/auth/refresh", {}, { withCredentials: true })
      .then((r) => {
        setAuth(r.data.data);
        return r.data.data;
      })
      .catch((e) => {
        setAuth(null);
        throw e;
      })
      .finally(() => (refreshing = null)))
  );
}
api.interceptors.request.use((c) => {
  const t = store.getState().auth.accessToken;
  if (t) c.headers.Authorization = "Bearer " + t;
  return c;
});
api.interceptors.response.use(
  (r) => r.data.data,
  async (e) => {
    const c = e.config;
    if (
      e.response?.status === 401 &&
      !c._retry &&
      !c.url.startsWith("/auth/")
    ) {
      c._retry = true;
      await restore();
      return api(c);
    }
    throw e;
  },
);
export const errorText = (e) => e.response?.data?.message || e.message;
