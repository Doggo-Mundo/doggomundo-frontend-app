import axios from "axios";
import { useAuthStore } from "@/stores/auth-store";
import { resetUserSession } from "@/lib/session";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/api";

// Sin Content-Type default: axios lo elige por payload — JSON para
// objetos, multipart/form-data (con boundary) para FormData. Fijar
// el default a application/json es un footgun: cualquier merge de
// headers (por ejemplo pasar `headers: { Authorization: ... }` sin
// spread) re-inyectaba application/json y el multipart perdía el
// boundary. Admin client ya lo omite — mantenemos la simetría.
export const api = axios.create({
  baseURL: API_BASE_URL,
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

function processQueue(error: unknown, token: string | null) {
  failedQueue.forEach((promise) => {
    if (token) {
      promise.resolve(token);
    } else {
      promise.reject(error);
    }
  });
  failedQueue = [];
}

export const SERVER_ERROR_MESSAGE =
  "Tuvimos un problema de nuestro lado. Intenta de nuevo en unos minutos; si sigue, escríbenos.";
export const UNREADABLE_ERROR_MESSAGE =
  "No pudimos completar la acción. Intenta de nuevo.";

/**
 * Las pantallas leen `error.response.data` para mostrar el motivo. Si el
 * servidor (o un proxy) responde HTML o texto — p. ej. la página
 * "Server Error (500)" de Django — eso terminaba en pantalla tal cual.
 * Aquí se reemplaza por `{ detail }` con un mensaje en español; un error
 * JSON del API (con `detail` o errores por campo) se deja intacto.
 */
export function normalizeErrorBody(error: unknown): void {
  if (!axios.isAxiosError(error) || !error.response) return;
  const { data, status } = error.response;
  if (data !== null && typeof data === "object") return;
  error.response.data = {
    detail: status >= 500 ? SERVER_ERROR_MESSAGE : UNREADABLE_ERROR_MESSAGE,
  };
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    normalizeErrorBody(error);
    const originalRequest = error.config;

    if (error.response?.status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then((token) => {
        originalRequest.headers.Authorization = `Bearer ${token}`;
        return api(originalRequest);
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    const refreshToken = localStorage.getItem("refresh_token");
    if (!refreshToken) {
      // No refresh token = session already dead. Wipe everything
      // user-scoped (React Query cache, cart, persisted stores,
      // banner dismissals) so the next user on the same browser
      // starts clean.
      resetUserSession();
      window.location.href = "/login";
      return Promise.reject(error);
    }

    try {
      const { data } = await axios.post(
        `${API_BASE_URL}/auth/token/refresh/`,
        { refresh: refreshToken },
      );
      const newToken = data.access;
      if (data.refresh) {
        localStorage.setItem("refresh_token", data.refresh);
      }
      useAuthStore.getState().setAccessToken(newToken);
      processQueue(null, newToken);
      originalRequest.headers.Authorization = `Bearer ${newToken}`;
      return api(originalRequest);
    } catch (refreshError) {
      processQueue(refreshError, null);
      // Refresh token was rejected — full session teardown so
      // no cached data from the expired session leaks to the
      // next user of this browser.
      resetUserSession();
      window.location.href = "/login";
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);
