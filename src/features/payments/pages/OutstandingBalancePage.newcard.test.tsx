import { describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OutstandingBalancePage } from "./OutstandingBalancePage";
import { server } from "@/test/msw-server";
import { renderWithProviders } from "@/test/test-utils";

// Stripe Elements no corre en jsdom: el formulario se simula y "agrega"
// la tarjeta pm_new igual que lo haría tras confirmar el SetupIntent.
vi.mock("@/features/payments/stripe-enabled", () => ({ stripeEnabled: () => true }));
// Mismo contrato que el real: refresca la lista de tarjetas y luego avisa
// con el id de la nueva.
vi.mock("@/features/payments/components/AddCardForm", async () => {
  const { useQueryClient } = await import("@tanstack/react-query");
  const { paymentMethodsKey } = await import("@/api/hooks/use-payments");
  return {
    AddCardForm: ({ onAdded }: { onAdded: (id: string) => void }) => {
      const qc = useQueryClient();
      return (
        <button
          type="button"
          onClick={async () => {
            await qc.invalidateQueries({ queryKey: paymentMethodsKey });
            onAdded("pm_new");
          }}
        >
          Simular tarjeta guardada
        </button>
      );
    },
  };
});

const API = "http://localhost/api";

describe("OutstandingBalancePage — tarjeta nueva", () => {
  it("selects the card just added and pays with it", async () => {
    let cards: unknown[] = [];
    let body: unknown = null;
    server.use(
      http.get(`${API}/payments/outstanding/`, () =>
        HttpResponse.json({
          total: "350.00",
          appointments: [{
            id: "appt-1", status: "completed", status_display: "Completada",
            scheduled_start: "2030-01-15T16:00:00Z", business_unit_name: "Lavado",
            location_name: "Carso Palmas", services: ["Lavado"], amount: "350.00",
          }],
        }),
      ),
      http.get(`${API}/payments/payment-methods/`, () =>
        HttpResponse.json({ payment_methods: cards }),
      ),
      http.post(`${API}/payments/outstanding/appt-1/pay/`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ total: "0.00", appointments: [] });
      }),
    );
    renderWithProviders(<OutstandingBalancePage />);

    const pay = await screen.findByRole("button", { name: /Pagar \$350/ });
    expect(pay).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: /Agregar/ }));
    cards = [
      { id: "pm_new", brand: "visa", last4: "4242", exp_month: 2, exp_year: 2055, is_default: false },
    ];
    await userEvent.click(screen.getByRole("button", { name: "Simular tarjeta guardada" }));

    expect(await screen.findByLabelText(/4242/)).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: /Pagar \$350/ }));
    await waitFor(() => expect(body).toEqual({ payment_method_id: "pm_new" }));
  });
});
