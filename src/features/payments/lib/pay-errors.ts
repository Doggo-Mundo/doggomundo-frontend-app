import axios from "axios";

const FALLBACK = "No pudimos procesar el pago. Intenta de nuevo.";

/** Mensaje del backend (`detail` o error de `payment_method_id`) para un
 *  400 de pagos/tarjetas; `fallback` si no viene uno legible. */
export function extractPayError(err: unknown, fallback = FALLBACK): string {
  if (!axios.isAxiosError(err)) return fallback;
  const data = err.response?.data as Record<string, unknown> | undefined;
  if (!data || typeof data !== "object") return fallback;
  for (const key of ["detail", "payment_method_id"]) {
    const val = data[key];
    if (Array.isArray(val) && val.length) return String(val[0]);
    if (typeof val === "string" && val) return val;
  }
  return fallback;
}
