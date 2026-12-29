import type { Appointment } from "./appointment";

/** Paso de un combo ("Reserva fácil"), en el orden en que se atiende. */
export interface BookingBundleStep {
  position: number;
  service: string;
  service_name: string;
  business_unit: string;
  business_unit_name: string;
  business_unit_code: string;
  pricing_mode: "FLAT" | "SIZE_COAT_MATRIX" | string;
  /** Precio del paso; con calculadora de grooming es el más bajo ("desde"). */
  price: string;
  duration_minutes: number;
  price_is_from: boolean;
}

/** Combo publicado en el home (GET /services/bundles/). */
export interface BookingBundle {
  id: string;
  location: string;
  location_name: string;
  name: string;
  public_description: string;
  image: string | null;
  max_gap_minutes: number;
  steps: BookingBundleStep[];
  /** Suma de los precios de los pasos ("desde" si hay grooming). */
  price_from: string;
  /** Duración mínima del combo, sin contar huecos entre pasos. */
  duration_minutes: number;
}

export interface BundleChainStep {
  service: string;
  start: string;
  end: string;
  slot_id: string;
  resource: string | null;
  staff_user: string | null;
}

/** Una forma de reservar el combo completo en horarios pegados. */
export interface BundleChain {
  start: string;
  end: string;
  steps: BundleChainStep[];
}

export interface BundleAvailabilityResponse {
  bundle: string;
  /** Día local America/Mexico_City (YYYY-MM-DD). */
  date: string;
  chains: BundleChain[];
}

export interface BundleStepPayload {
  scheduled_start: string;
  slot_id: string;
}

export interface BookBundlePayload {
  pet: string;
  steps: BundleStepPayload[];
  notes?: string;
  stripe_payment_method_id?: string;
}

export interface RescheduleBundlePayload {
  steps: BundleStepPayload[];
  notes?: string;
}

/** Combo reservado (POST .../book/ y .../reschedule/). */
export interface AppointmentGroup {
  id: string;
  bundle: string | null;
  name_snapshot: string;
  pet: string | null;
  pet_name: string | null;
  appointments: Appointment[];
  created_at: string;
}

/** 400 de cancelar combo cuando hay pasos dentro de la ventana de 12 h. */
export interface GroupLateCancelBody {
  error: string;
  code: "late_cancel";
  late_steps: number;
}

/** "¿Le agregas algo?" — siguiente servicio de un combo que se le puede
 *  pegar a una cita suelta (GET /appointments/<id>/chain-options/). */
export interface ChainOption {
  bundle: string;
  bundle_name: string;
  service: string;
  service_name: string;
  business_unit_name: string;
  start: string;
  end: string;
  slot_id: string;
  /** Cotizado para la mascota de la cita. */
  price: string;
}

export interface ChainAppointmentPayload {
  bundle: string;
  scheduled_start: string;
  slot_id: string;
}
