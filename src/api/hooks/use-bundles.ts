import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { appointmentKeys } from "@/api/hooks/use-appointments";
import type {
  AppointmentGroup,
  BookBundlePayload,
  BookingBundle,
  BundleAvailabilityResponse,
  ChainAppointmentPayload,
  ChainOption,
  RescheduleBundlePayload,
} from "@/types/bundle";

export const bundleKeys = {
  all: ["bundles"] as const,
  list: () => [...bundleKeys.all, "list"] as const,
  availability: (id: string, date: string, pet: string) =>
    [...bundleKeys.all, "availability", id, date, pet] as const,
};

/** Bajo `appointmentKeys` para que se refresque junto con la cita. */
const chainOptionsKey = (appointmentId: string) =>
  [...appointmentKeys.all, "chain-options", appointmentId] as const;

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
      // Los horarios recién tomados ya no se deben sugerir.
      qc.invalidateQueries({ queryKey: [...bundleKeys.all, "availability"] });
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

/** "¿Le agregas algo?": servicios que siguen en algún combo de la
 *  sucursal, en el primer horario libre al terminar la cita. */
export function useChainOptions(appointmentId: string | null) {
  return useQuery({
    queryKey: chainOptionsKey(appointmentId ?? ""),
    queryFn: () =>
      api
        .get<ChainOption[]>(`/appointments/${appointmentId}/chain-options/`)
        .then((r) => r.data),
    enabled: !!appointmentId,
    staleTime: 30 * 1000,
    retry: false,
  });
}

/** Reserva la sugerencia y liga ambas citas en un combo. */
export function useChainAppointment(appointmentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: ChainAppointmentPayload) =>
      api
        .post<AppointmentGroup>(`/appointments/${appointmentId}/chain/`, data)
        .then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: appointmentKeys.all });
    },
  });
}
