import { describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { PaymentMethodsPage } from "./PaymentMethodsPage";
import { server } from "@/test/msw-server";
import { renderWithProviders } from "@/test/test-utils";

vi.mock("@/features/payments/stripe-enabled", () => ({ stripeEnabled: () => true }));

const API = "http://localhost/api";

describe("PaymentMethodsPage", () => {
  it("explains why the only card can't be deleted while there are bookings", async () => {
    server.use(
      http.get(`${API}/payments/payment-methods/`, () =>
        HttpResponse.json({
          payment_methods: [
            { id: "pm_only", brand: "visa", last4: "9161", exp_month: 7, exp_year: 2031, is_default: true },
          ],
        }),
      ),
      http.delete(`${API}/payments/payment-methods/pm_only/`, () =>
        HttpResponse.json(
          { detail: "No puedes eliminar tu única tarjeta mientras tengas citas agendadas." },
          { status: 400 },
        ),
      ),
    );
    renderWithProviders(
      <>
        <Toaster />
        <PaymentMethodsPage />
      </>,
    );

    await userEvent.click(await screen.findByRole("button", { name: "Eliminar tarjeta" }));
    await userEvent.click(await screen.findByRole("button", { name: "Eliminar" }));

    expect(
      await screen.findByText(/única tarjeta mientras tengas citas agendadas/),
    ).toBeInTheDocument();
  });
});
