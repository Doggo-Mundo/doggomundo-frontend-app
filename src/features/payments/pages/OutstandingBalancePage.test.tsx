import { describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OutstandingBalancePage } from "./OutstandingBalancePage";
import { server } from "@/test/msw-server";
import { renderWithProviders } from "@/test/test-utils";

const API = "http://localhost/api";

const debt = {
  total: "450.00",
  appointments: [
    {
      id: "appt-1",
      status: "penalty_no_show",
      status_display: "No se presentó con cargo",
      scheduled_start: "2030-01-15T16:00:00Z",
      business_unit_name: "Grooming",
      location_name: "Polanco",
      services: ["Corte completo"],
      amount: "450.00",
    },
  ],
};

const cards = {
  payment_methods: [
    { id: "pm_default", brand: "visa", last4: "4242", exp_month: 4, exp_year: 2031, is_default: true },
    { id: "pm_other", brand: "mastercard", last4: "5555", exp_month: 1, exp_year: 2032, is_default: false },
  ],
};

function mockBalance(initial = debt) {
  let current = initial;
  server.use(
    http.get(`${API}/payments/outstanding/`, () => HttpResponse.json(current)),
    http.get(`${API}/payments/payment-methods/`, () => HttpResponse.json(cards)),
  );
  return {
    settle: () => {
      current = { total: "0.00", appointments: [] };
    },
  };
}

describe("OutstandingBalancePage", () => {
  it("lists the debt and pays it with the default card", async () => {
    const balance = mockBalance();
    let body: unknown = null;
    server.use(
      http.post(`${API}/payments/outstanding/appt-1/pay/`, async ({ request }) => {
        body = await request.json();
        balance.settle();
        return HttpResponse.json({ total: "0.00", appointments: [] });
      }),
    );
    renderWithProviders(<OutstandingBalancePage />);

    expect(await screen.findByText("Corte completo")).toBeInTheDocument();
    expect(screen.getByText("No se presentó con cargo", { exact: false })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Pagar/ }));

    await waitFor(() =>
      expect(body).toEqual({ payment_method_id: "pm_default" }),
    );
    expect(await screen.findByText("No tienes pagos pendientes")).toBeInTheDocument();
  });

  it("pays with the card the customer picks", async () => {
    mockBalance();
    let body: unknown = null;
    server.use(
      http.post(`${API}/payments/outstanding/appt-1/pay/`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ total: "0.00", appointments: [] });
      }),
    );
    renderWithProviders(<OutstandingBalancePage />);

    await userEvent.click(await screen.findByLabelText(/5555/));
    await userEvent.click(screen.getByRole("button", { name: /Pagar/ }));

    await waitFor(() => expect(body).toEqual({ payment_method_id: "pm_other" }));
  });

  it("shows the decline message from the backend", async () => {
    mockBalance();
    server.use(
      http.post(`${API}/payments/outstanding/appt-1/pay/`, () =>
        HttpResponse.json(
          { detail: "La tarjeta no tiene fondos suficientes. Intenta con otra tarjeta." },
          { status: 400 },
        ),
      ),
    );
    renderWithProviders(<OutstandingBalancePage />);

    await userEvent.click(await screen.findByRole("button", { name: /Pagar/ }));

    expect(await screen.findByText(/fondos suficientes/)).toBeInTheDocument();
  });

  it("pays a combo once: one charge covers every step", async () => {
    const step = (id: string, service: string, amount: string) => ({
      ...debt.appointments[0],
      id,
      status: "completed",
      status_display: "Completada",
      services: [service],
      amount,
      appointment_group_id: "g1",
      appointment_group_name: "Baño + Corte",
    });
    const balance = mockBalance({
      total: "300.00",
      appointments: [step("appt-1", "Baño", "100.00"), step("appt-2", "Corte", "200.00")],
    });
    const paid: string[] = [];
    server.use(
      http.post(`${API}/payments/outstanding/:id/pay/`, ({ params }) => {
        paid.push(String(params.id));
        balance.settle();
        return HttpResponse.json({ total: "0.00", appointments: [] });
      }),
    );
    renderWithProviders(<OutstandingBalancePage />);

    expect(await screen.findByText("Corte")).toBeInTheDocument();
    expect(screen.getAllByText("Combo Baño + Corte")).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: /Pagar/ }));

    expect(await screen.findByText("No tienes pagos pendientes")).toBeInTheDocument();
    expect(paid).toEqual(["appt-1"]);
  });

  it("shows the empty state without debt", async () => {
    mockBalance({ total: "0.00", appointments: [] });
    renderWithProviders(<OutstandingBalancePage />);
    expect(await screen.findByText("No tienes pagos pendientes")).toBeInTheDocument();
  });
});
