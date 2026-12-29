/**
 * "Reservar las N citas" con tarjeta obligatoria: las citas de las otras
 * mascotas reusan la tarjeta con la que se garantizó la primera. Sin ella,
 * con BOOKING_REQUIRES_CARD el backend las rechaza.
 *
 * Archivo aparte porque mockea Stripe (en los demás tests está apagado).
 */
import { forwardRef, useImperativeHandle } from "react";
import { describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { BookingReviewPage } from "./BookingReviewPage";
import { useBookingFlowStore } from "@/stores/booking-flow-store";
import { server } from "@/test/msw-server";
import { makeTestQueryClient } from "@/test/test-utils";
import { makePetListItem } from "@/test/fixtures";

vi.mock("@/features/payments/stripe-enabled", () => ({ stripeEnabled: () => true }));
vi.mock("@/features/booking/components/PaymentSection", () => ({
  PaymentSection: forwardRef(function FakePaymentSection(_props, ref) {
    useImperativeHandle(ref, () => ({ confirm: async () => "pm_card" }));
    return <div>Tarjeta</div>;
  }),
}));

const API = "http://localhost/api";

function created(id: string, pet: string) {
  return {
    id,
    business_unit: "bu-1",
    business_unit_name: "Grooming Polanco",
    pet,
    scheduled_start: "2030-01-15T16:00:00Z",
    scheduled_end: "2030-01-15T17:00:00Z",
    status: "scheduled",
    status_display: "Programada",
    channel: "web",
    notes: "",
    items: [],
    created_at: "2030-01-01T00:00:00Z",
    updated_at: "2030-01-01T00:00:00Z",
  };
}

function slot(slotId: string, start: string, end: string) {
  return { start, end, slot_id: slotId, resource: "res-1", staff_user: null };
}

describe("BookingReviewPage — tarjeta en 'Reservar las N citas'", () => {
  it("las citas de las otras mascotas llevan la tarjeta de la primera", async () => {
    useBookingFlowStore.setState({
      businessUnitCode: "GROOMING",
      location: {
        id: "loc-1",
        name: "Sucursal Polanco",
        address: "Av. Polanco 1",
        businessUnitId: "bu-1",
        businessUnitName: "Grooming Polanco",
      },
      service: {
        id: "srv-1",
        name: "Corte completo",
        price: "450.00",
        durationMinutes: 60,
        requiresPet: true,
        pricingMode: "FLAT",
      },
      slot: {
        slotId: "slot-1",
        start: "2030-01-15T16:00:00Z",
        end: "2030-01-15T17:00:00Z",
        resource: "res-1",
      },
      pet: { id: "pet-1", name: "Nala" },
      notes: "",
    });
    const bodies: { pet: string; stripe_payment_method_id?: string }[] = [];
    server.use(
      http.post(`${API}/appointments/`, async ({ request }) => {
        const body = (await request.json()) as (typeof bodies)[number];
        bodies.push(body);
        return HttpResponse.json(created(`appt-${bodies.length}`, body.pet), {
          status: 201,
        });
      }),
      http.get(`${API}/pets/`, () =>
        HttpResponse.json({
          count: 3,
          next: null,
          previous: null,
          results: [
            makePetListItem({ id: "pet-1", name: "Nala" }),
            makePetListItem({ id: "pet-2", name: "Max" }),
            makePetListItem({ id: "pet-3", name: "Luna" }),
          ],
        }),
      ),
      http.get(`${API}/appointments/availability/`, () =>
        HttpResponse.json({
          service: "srv-1",
          date: "2030-01-15",
          duration_minutes: 60,
          starts: [
            slot("slot-2", "2030-01-15T17:00:00Z", "2030-01-15T18:00:00Z"),
            slot("slot-3", "2030-01-15T18:00:00Z", "2030-01-15T19:00:00Z"),
          ],
        }),
      ),
    );

    const user = userEvent.setup();
    render(
      <QueryClientProvider client={makeTestQueryClient()}>
        <MemoryRouter initialEntries={["/book/review"]}>
          <Routes>
            <Route path="/book/review" element={<BookingReviewPage />} />
            <Route path="/my/appointments" element={<div>Mis citas</div>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await user.click(screen.getByRole("button", { name: /confirmar reserva/i }));
    await user.click(await screen.findByRole("button", { name: /reservar las 2 citas/i }));

    await waitFor(() => expect(bodies).toHaveLength(3));
    expect(bodies.map((b) => b.stripe_payment_method_id)).toEqual([
      "pm_card",
      "pm_card",
      "pm_card",
    ]);
  });
});
