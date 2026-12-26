// Use the active production API directly. Do not let a stale or incorrect
// VITE_API_URL build variable send authentication requests to an old backend.
export const API_ORIGIN = "https://backend-xguu.onrender.com";
export const API_BASE_URL = `${API_ORIGIN}/api`;
