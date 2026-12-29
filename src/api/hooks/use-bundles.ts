import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { appointmentKeys } from "@/api/hooks/use-appointments";
import type {
  AppointmentGroup,
  BookBundlePayload,
  BookingBundle,
  BundleAvailabilityResponse,
  RescheduleBundlePayload,
} from "@/types/bundle";

export const bundleKeys = {
  all: ["bundles"] as const,
  list: () => [...bundleKeys.all, "list"] as const,
  availability: (id: string, date: string, pet: string) =>
    [...bundleKeys.all, "availability", id, date, pet] as const,
};

/** Combos publicados en el home ("Reserva fácil"). Sin paginar. */
export function useBundles() {
  return useQuery({
    queryKey: bundleKeys.list(),
    queryFn: () =>
      api.get<BookingBundle[]>("/services/bundles/").then((r) => r.data),
    staleTime: 5 * 60 * 1000,
  });
}

/** Cadenas de horarios pegados del combo para una mascota en un día
 *  local (CDMX). Sin retry: un 400 `pet_missing_data` no se arregla
 *  reintentando. */
export function useBundleAvailability(
  bundleId: string | null,
  date: string,
  petId: string | null,
) {
  return useQuery({
    queryKey: bundleKeys.availability(bundleId ?? "", date, petId ?? ""),
    queryFn: () =>
      api
        .get<BundleAvailabilityResponse>(
          `/appointments/bundles/${bundleId}/availability/`,
          { params: { date, pet: petId } },
        )
        .then((r) => r.data),
    enabled: !!bundleId && !!petId && !!date,
    staleTime: 30 * 1000,
    retry: false,
  });
}

export function useBookBundle(bundleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: BookBundlePayload) =>
      api
        .post<AppointmentGroup>(`/appointments/bundles/${bundleId}/book/`, data)
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: appointmentKeys.lists() });
    },
  });
}

/** Mueve el combo completo: responde con el combo nuevo. */
export function useRescheduleBundle(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: RescheduleBundlePayload) =>
      api
        .post<AppointmentGroup>(`/appointments/groups/${groupId}/reschedule/`, data)
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: appointmentKeys.all });
    },
  });
}

/** Cancela todos los pasos pendientes del combo. Con pasos dentro de la
 *  ventana de 12 h el backend exige `acknowledgePenalty`. */
export function useCancelBundle(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ acknowledgePenalty }: { acknowledgePenalty?: boolean } = {}) =>
      api
        .post<AppointmentGroup>(
          `/appointments/groups/${groupId}/cancel/`,
          acknowledgePenalty ? { acknowledge_penalty: true } : {},
        )
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: appointmentKeys.all });
    },
  });
}
