const configuredApiUrl = String(import.meta.env.VITE_API_URL || "").trim();

// Keep the deployed backend reachable even if VITE_API_URL is omitted at build time.
// The configured value remains authoritative when present.
const apiUrl = configuredApiUrl || "https://backend-xguu.onrender.com/api";
const normalizedApiUrl = apiUrl.replace(/\//+$/, "");

export const API_BASE_URL = normalizedApiUrl.endsWith("/api")
  ? normalizedApiUrl
  : `${normalizedApiUrl}/api`;

export const API_ORIGIN = API_BASE_URL.replace(/\//api$/, "");
