import axios from "axios";
import type { BookingBundle } from "@/types/bundle";

/** "$650" o "Desde $650" si algún paso cotiza por tamaño/pelo. */
export function bundlePriceLabel(bundle: BookingBundle): string | null {
  const n = Number(bundle.price_from);
  if (!Number.isFinite(n) || n <= 0) return null;
  const amount = `$${n.toLocaleString("es-MX")}`;
  return bundle.steps.some((s) => s.price_is_from) ? `Desde ${amount}` : amount;
}

/** "Baño → Corte": los servicios del combo en orden. */
export function bundleStepsLabel(bundle: BookingBundle): string {
  return bundle.steps.map((s) => s.service_name).join(" → ");
}

/** Mensaje legible de un error del API de combos. Reservar un combo
 *  responde `{"steps": [mensaje], "step": n, "errors": {...}}` cuando un
 *  paso falla; adeudos y tarjeta vienen como en la reserva normal. */
export function bundleApiError(err: unknown, fallback: string): string {
  if (!axios.isAxiosError(err)) return fallback;
  const data = err.response?.data;
  if (!data || typeof data !== "object") return fallback;
  const record = data as Record<string, unknown>;
  for (const key of [
    "steps",
    "error",
    "detail",
    "outstanding_balance",
    "stripe_payment_method_id",
    "non_field_errors",
    "pet",
  ]) {
    const val = record[key];
    if (Array.isArray(val) && val.length && typeof val[0] === "string") return val[0];
    if (typeof val === "string" && val) return val;
  }
  return fallback;
}

export function isOutstandingBalanceError(err: unknown): boolean {
  if (!axios.isAxiosError(err)) return false;
  const data = err.response?.data;
  return Boolean(data && typeof data === "object" && "outstanding_balance" in data);
}

/** 400 de cancelar combo con pasos dentro de la ventana de 12 h. */
export function lateCancelSteps(err: unknown): number {
  if (!axios.isAxiosError(err) || err.response?.status !== 400) return 0;
  const data = err.response.data as { code?: string; late_steps?: number } | undefined;
  return data?.code === "late_cancel" ? (data.late_steps ?? 0) : 0;
}
