import type { AppointmentGroupInfo } from "@/types/appointment";
import type { BookingBundle, BundleAvailabilityResponse } from "@/types/bundle";

export function makeBundle(overrides: Partial<BookingBundle> = {}): BookingBundle {
  return {
    id: "bundle-1",
    location: "loc-1",
    location_name: "Doggo Mundo Polanco",
    name: "Baño + Corte",
    public_description: "",
    image: null,
    max_gap_minutes: 15,
    steps: [
      {
        position: 0,
        service: "srv-bath",
        service_name: "Baño",
        business_unit: "bu-wash",
        business_unit_name: "Doggo Spa",
        business_unit_code: "GROOMING",
        pricing_mode: "FLAT",
        price: "250.00",
        duration_minutes: 45,
        price_is_from: false,
      },
      {
        position: 1,
        service: "srv-cut",
        service_name: "Corte",
        business_unit: "bu-groom",
        business_unit_name: "Doggo Spa",
        business_unit_code: "GROOMING",
        pricing_mode: "FLAT",
        price: "400.00",
        duration_minutes: 60,
        price_is_from: false,
      },
    ],
    price_from: "650.00",
    duration_minutes: 105,
    ...overrides,
  };
}

export function makeChains(): BundleAvailabilityResponse {
  return {
    bundle: "bundle-1",
    date: "2030-03-05",
    chains: [
      {
        start: "2030-03-05T15:00:00Z",
        end: "2030-03-05T16:45:00Z",
        steps: [
          {
            service: "srv-bath",
            start: "2030-03-05T15:00:00Z",
            end: "2030-03-05T15:45:00Z",
            slot_id: "slot-bath",
            resource: "tub",
            staff_user: null,
          },
          {
            service: "srv-cut",
            start: "2030-03-05T15:45:00Z",
            end: "2030-03-05T16:45:00Z",
            slot_id: "slot-cut",
            resource: "table",
            staff_user: null,
          },
        ],
      },
    ],
  };
}

export function makeGroupInfo(
  overrides: Partial<AppointmentGroupInfo> = {},
): AppointmentGroupInfo {
  return {
    id: "group-1",
    bundle: "bundle-1",
    name: "Baño + Corte",
    position: 0,
    max_gap_minutes: 15,
    steps: [
      {
        id: "appt-1",
        position: 0,
        service_name: "Baño",
        scheduled_start: "2030-03-05T15:00:00Z",
        scheduled_end: "2030-03-05T15:45:00Z",
        status: "scheduled",
        status_display: "Programada",
      },
      {
        id: "appt-2",
        position: 1,
        service_name: "Corte",
        scheduled_start: "2030-03-05T15:45:00Z",
        scheduled_end: "2030-03-05T16:45:00Z",
        status: "scheduled",
        status_display: "Programada",
      },
    ],
    ...overrides,
  };
}
