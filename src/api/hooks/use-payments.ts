import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";

export interface SetupIntentResponse {
  client_secret: string;
  setup_intent_id: string;
}

export interface PaymentMethod {
  id: string;
  brand: string;
  last4: string;
  exp_month: number;
  exp_year: number;
  is_default: boolean;
}

interface PaymentMethodsResponse {
  payment_methods: PaymentMethod[];
}

export const paymentMethodsKey = ["payment-methods"] as const;

/**
 * Kick off a SetupIntent on the backend. Returns a client_secret that
 * the Stripe Elements provider uses to mount the PaymentElement.
 *
 * Mutation (not query) because each booking flow needs a fresh
 * SetupIntent — caching across pages would risk reusing a confirmed
 * intent or a stale one.
 */
export function useCreateSetupIntent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<SetupIntentResponse> => {
      const { data } = await api.post<SetupIntentResponse>(
        "/payments/setup-intent/",
      );
      return data;
    },
    // After a successful SetupIntent + confirm, the new card lives in
    // Stripe. Invalidate the local list so the next render fetches it.
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: paymentMethodsKey });
    },
  });
}

export function usePaymentMethods() {
  return useQuery({
    queryKey: paymentMethodsKey,
    queryFn: async (): Promise<PaymentMethod[]> => {
      const { data } = await api.get<PaymentMethodsResponse>(
        "/payments/payment-methods/",
      );
      return data.payment_methods;
    },
    staleTime: 30_000,
  });
}

export function useDeletePaymentMethod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (pmId: string) => {
      await api.delete(`/payments/payment-methods/${pmId}/`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: paymentMethodsKey });
    },
  });
}

export function useSetDefaultPaymentMethod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (pmId: string) => {
      await api.post(`/payments/payment-methods/${pmId}/set-default/`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: paymentMethodsKey });
    },
  });
}

// ---------------------------------------------------------------------------
// Adeudos: citas cuyo cobro con tarjeta falló (no-show / cancelación tardía
// o servicio completado). Mientras haya adeudos el backend rechaza nuevas
// reservas desde la app.
// ---------------------------------------------------------------------------

export interface OutstandingAppointment {
  id: string;
  status: string;
  status_display: string;
  scheduled_start: string;
  business_unit_name: string;
  location_name: string;
  services: string[];
  amount: string;
  /** Paso de un combo: pagar cualquiera de sus pasos cobra el combo completo. */
  appointment_group_id?: string | null;
  appointment_group_name?: string | null;
}

export interface OutstandingBalance {
  total: string;
  appointments: OutstandingAppointment[];
}

export const outstandingBalanceKey = ["outstanding-balance"] as const;

export function useOutstandingBalance(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: outstandingBalanceKey,
    queryFn: async (): Promise<OutstandingBalance> => {
      const { data } = await api.get<OutstandingBalance>(
        "/payments/outstanding/",
      );
      return data;
    },
    staleTime: 30_000,
    enabled: options.enabled ?? true,
  });
}

export function hasOutstandingBalance(data: OutstandingBalance | undefined): boolean {
  return Number(data?.total ?? 0) > 0;
}

export function usePayOutstanding() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (vars: { appointmentId: string; paymentMethodId: string }) => {
      const { data, status } = await api.post(
        `/payments/outstanding/${vars.appointmentId}/pay/`,
        { payment_method_id: vars.paymentMethodId },
      );
      return { data, pending: status === 202 };
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: outstandingBalanceKey });
      qc.invalidateQueries({ queryKey: ["appointments"] });
    },
  });
}
