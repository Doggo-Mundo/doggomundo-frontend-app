import axios from "axios";

const FALLBACK = "No pudimos procesar el pago. Intenta de nuevo.";

/** Mensaje del backend para un cobro de adeudo fallido (400). */
export function extractPayError(err: unknown): string {
  if (!axios.isAxiosError(err)) return FALLBACK;
  const data = err.response?.data as Record<string, unknown> | undefined;
  if (!data || typeof data !== "object") return FALLBACK;
  for (const key of ["detail", "payment_method_id"]) {
    const val = data[key];
    if (Array.isArray(val) && val.length) return String(val[0]);
    if (typeof val === "string" && val) return val;
  }
  return FALLBACK;
}
