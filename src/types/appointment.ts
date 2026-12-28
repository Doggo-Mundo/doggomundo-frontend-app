import type { BusinessUnitCode } from "./business-unit";

export type AppointmentStatus =
  | "scheduled"
  | "checked_in"
  | "completed"
  | "cancelled"
  | "no_show"
  // Penalty-cancellation flow. `penalty_cancel` is set by the customer
  // confirming a late cancel; the two no-show variants are admin-only.
  | "penalty_cancel"
  | "penalty_no_show"
  | "graced_no_show"
  // Set by the nightly cronjob when an appointment's scheduled_end passes
  // without a final transition. Admin resolves it — the customer only sees
  // it as "awaiting closure", never as an actionable state.
  | "pending_review";

export const APPOINTMENT_STATUS_LABEL: Record<AppointmentStatus, string> = {
  scheduled: "Programada",
  checked_in: "En curso",
  completed: "Completada",
  cancelled: "Cancelada",
  no_show: "No asistió",
  penalty_cancel: "Cancelada con cargo",
  penalty_no_show: "No asistió (con cargo)",
  graced_no_show: "No asistió (sin cargo)",
  pending_review: "Pendiente de cierre",
};

export type AppointmentChannel = "walkin" | "phone" | "whatsapp" | "web";

export type AppointmentItemStatus = "planned" | "done" | "skipped";

export interface AppointmentItem {
  id: string;
  service: string;
  service_name: string;
  duration_minutes_snapshot: number | null;
  price_snapshot: string | null;
  /** El servicio va con un crédito de la membresía: una cancelación
   *  tardía o no-show descuenta el crédito en vez de cobrar a la tarjeta. */
  use_entitlement?: boolean;
  status: AppointmentItemStatus;
  line_notes: string;
}

export interface AppointmentListItem {
  id: string;
  business_unit: string;
  business_unit_name: string;
  /** Name of the first booked service. Null when no items (legacy data). */
  primary_service_name: string | null;
  pet: string | null;
  scheduled_start: string;
  scheduled_end: string;
  status: AppointmentStatus;
  status_display: string;
  channel: AppointmentChannel;
  /** Combo ("Reserva fácil") al que pertenece la cita; null si es suelta. */
  group_info?: AppointmentGroupInfo | null;
  created_at: string;
}

export interface AppointmentGroupStep {
  id: string;
  position: number | null;
  service_name: string;
  scheduled_start: string;
  scheduled_end: string;
  status: AppointmentStatus;
  status_display: string;
}

/** Combo reservado de una cita. `steps` y `max_gap_minutes` solo vienen
 *  en el detalle. `bundle` es la plantilla (null si ya no existe). */
export interface AppointmentGroupInfo {
  id: string;
  bundle: string | null;
  name: string;
  position: number | null;
  steps?: AppointmentGroupStep[];
  max_gap_minutes?: number | null;
}

export interface Appointment extends AppointmentListItem {
  /** F-H2: BU code (FOTO / GROOMING / etc.). El customer app lo
   *  usa para condicionar UI como la galería. */
  business_unit_code?: string;
  notes: string;
  items: AppointmentItem[];
  /** F-F.3: true cuando el pet no tiene VaccinationRecord activo
   *  con next_due_date >= hoy. Soft warning — no bloquea reserva;
   *  la UI muestra un mensaje friendly recordando subir la
   *  cartilla al día antes del servicio. */
  vaccination_warning?: boolean;
  /** Productos que pidió al reservar; null si no hay o se anularon. */
  booking_extras?: BookingExtras | null;
  updated_at: string;
}

export interface BookingExtras {
  /** Orden de la cita (detalle del cobro). */
  order: string;
  delivered: boolean;
  lines: {
    description: string;
    quantity: number;
    line_total: string;
    /** Unidades que se le reembolsaron. */
    refunded_quantity: number;
  }[];
}

export interface AppointmentListParams {
  page?: number;
  status?: AppointmentStatus;
}

export interface CreateAppointmentItemPayload {
  service: string;
  resource?: string | null;
  /**
   * The UUID of the ScheduleSlot the customer picked. The backend uses it
   * to copy the slot's `staff_user` onto the AppointmentItem so the next
   * customer's slot-availability query correctly sees this staff as busy.
   */
  slot_id?: string;
  /**
   * Three-valued. true = redeem entitlement for this item, false = pay
   * out of pocket (save the benefit for later), undefined = let the
   * backend auto-detect coverage. The wizard explicitly sends true/
   * false after the customer interacts with the coverage card.
   */
  use_entitlement?: boolean;
  /** F-G extras-at-check-in: GroomingExtra ids pre-seleccionados en
   *  el paso de extras del wizard (solo aplica a servicios con
   *  calculadora de tamaño/pelo — ver GroomingExtrasPickerPage).
   *  Uno de precio fijo se cobra junto con el servicio al completar
   *  la cita; uno de rango queda pendiente hasta que staff confirma
   *  el precio final en check-in. */
  extras?: string[];
}

/** F4-D add-on line — a retail product purchased through the wizard
 *  "Extras" step. Backend re-validates that the product is active AND
 *  flagged is_addon_offering; the frontend already restricts the picker
 *  to that subset via the /retail/products/?addons_only=true endpoint. */
export interface CreateAppointmentAddonPayload {
  product_id: string;
  quantity: number;
}

export interface CreateAppointmentPayload {
  business_unit: string;
  pet: string | null;
  scheduled_start: string;
  /** Opcional: si se omite, el backend calcula start + duración real
   *  (incluida la de la calculadora de tamaño/pelo). El wizard ya no
   *  lo manda — ver GET /appointments/availability/. */
  scheduled_end?: string;
  channel: AppointmentChannel;
  notes?: string;
  items: CreateAppointmentItemPayload[];
  /** F4-D: optional list of retail add-ons picked in the wizard step.
   *  Omit or empty for bookings without cross-sell. */
  products?: CreateAppointmentAddonPayload[];
  /** Stripe PaymentMethod id (pm_*) confirmed via SetupIntent in the
   *  wizard payment step. Optional — booking sin método queda
   *  payment_status=pending hasta cobro manual. */
  stripe_payment_method_id?: string;
}

export interface RescheduleAppointmentPayload {
  scheduled_start?: string;
  scheduled_end?: string;
  notes?: string;
}

/** Un inicio reservable devuelto por GET /appointments/availability/.
 *  Ya viene filtrado (libre y en el futuro); `end` = start + la
 *  duración real del servicio para la mascota elegida. */
export interface AvailabilityStart {
  start: string;
  end: string;
  slot_id: string;
  resource: string | null;
  staff_user: string | null;
}

export interface AvailabilityResponse {
  service: string;
  /** Día local America/Mexico_City (YYYY-MM-DD). */
  date: string;
  duration_minutes: number;
  starts: AvailabilityStart[];
}

export interface AvailabilityParams {
  service: string;
  /** Día local America/Mexico_City (YYYY-MM-DD). */
  date: string;
  /** Obligatorio para servicios SIZE_COAT_MATRIX; opcional en FLAT. */
  pet?: string;
}

/** 400 de availability cuando la mascota no tiene peso/tipo de pelo. */
export interface AvailabilityErrorBody {
  error?: string;
  code?: "pet_missing_data" | "no_pricing" | string;
  missing?: ("weight" | "coat_type")[];
}

export type { BusinessUnitCode };
