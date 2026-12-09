import axios from "axios";

const DEFAULT_API_URL = "https://back-spservice.onrender.com/api/v1";
// const DEFAULT_API_URL = "http://localhost:3000/api/v1";

const rawEnvUrl =
  typeof process !== "undefined" ? process.env?.NEXT_PUBLIC_API_URL : undefined;
// Si l'environnement pointe encore vers l'ancien Railway, on ignore cette ancienne URL
const ENV_API_URL =
  rawEnvUrl && !rawEnvUrl.includes("railway.app") ? rawEnvUrl : undefined;

function resolveBaseUrl(): string {
  if (typeof window !== "undefined") {
    try {
      const proto = window.location.protocol || "";
      const host = window.location.hostname || "";
      // En Electron / Capacitor, toujours appeler l'URL complète du backend
      if (proto.startsWith("capacitor") || proto === "file:") {
        return ENV_API_URL || DEFAULT_API_URL;
      }
      // En développement web local (ex: http://localhost:3001), passer par le proxy same-origin
      // Next.js (/api/v1) pour éviter tout blocage CORS preflight (Access-Control-Allow-Headers: * + credentials: true)
      if (
        !ENV_API_URL &&
        DEFAULT_API_URL.includes("localhost:") &&
        (host === "localhost" || host === "127.0.0.1")
      ) {
        return "/api/v1";
      }
    } catch {
      // ignore
    }
  }
  return ENV_API_URL || DEFAULT_API_URL;
}

const API_URL = resolveBaseUrl();

const axiosInstance = axios.create({
  baseURL: (API_URL || "").trim().replace(/\/+$/, ""),
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 25000,
});

if (typeof window !== "undefined") {
  console.log("🔍 Axios baseURL:", axiosInstance.defaults.baseURL);
}

const PUBLIC_AUTH_PATHS = [
  "/auth/login",
  "/auth/register",
  "/auth/forgot-password",
  "/auth/reset-password",
];

// ─────────────────────────────────────────────
axiosInstance.interceptors.request.use(
  (config) => {
    if (typeof window === "undefined") return config;

    const reqUrl = config.url || "";
    const isPublicAuth = PUBLIC_AUTH_PATHS.some((p) => reqUrl.includes(p));
    if (isPublicAuth) {
      return config;
    }

    const isOnline = navigator.onLine;

    if (isOnline) {
      const token = localStorage.getItem("access_token");
      if (token) config.headers.Authorization = `Bearer ${token}`;
    } else {
      const offlineToken = localStorage.getItem("offline_token");
      const offlineExpiry = localStorage.getItem("offline_token_expiry");
      const offlineValid =
        offlineToken && offlineExpiry && new Date(offlineExpiry) > new Date();

      if (offlineValid) {
        config.headers.Authorization = `Bearer ${offlineToken}`;
      } else {
        const token = localStorage.getItem("access_token");
        if (token) config.headers.Authorization = `Bearer ${token}`;
      }
    }

    return config;
  },
  (error) => Promise.reject(error)
);

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    return Promise.reject(error);
  }
);

export default axiosInstance;
