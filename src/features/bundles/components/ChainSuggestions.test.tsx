import { describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { screen, waitFor } from "@testing-library/react";
import { ChainSuggestions } from "./ChainSuggestions";
import { renderWithProviders } from "@/test/test-utils";
import { server } from "@/test/msw-server";

const API = "http://localhost/api";

const OPTION = {
  bundle: "bundle-1",
  bundle_name: "Baño + Corte",
  service: "srv-cut",
  service_name: "Corte",
  business_unit_name: "Doggo Spa",
  start: "2030-03-05T16:00:00Z",
  end: "2030-03-05T17:00:00Z",
  slot_id: "slot-cut",
  price: "400.00",
};

function withOptions(options: unknown[]) {
  server.use(
    http.get(`${API}/appointments/appt-1/chain-options/`, () => HttpResponse.json(options)),
  );
}

describe("ChainSuggestions", () => {
  it("no aparece sin sugerencias", async () => {
    const { container } = renderWithProviders(
      <ChainSuggestions appointmentId="appt-1" petName="Nala" />,
    );
    await new Promise((r) => setTimeout(r, 20));
    expect(container).toBeEmptyDOMElement();
  });

  it("ofrece el siguiente servicio con horario y precio, y lo agrega", async () => {
    withOptions([OPTION]);
    let body: unknown = null;
    server.use(
      http.post(`${API}/appointments/appt-1/chain/`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ id: "group-1", appointments: [] }, { status: 201 });
      }),
    );
    const onAdded = vi.fn();
    const { user } = renderWithProviders(
      <ChainSuggestions appointmentId="appt-1" petName="Nala" onAdded={onAdded} />,
    );

    expect(await screen.findByText("¿Le agregas algo a Nala?")).toBeInTheDocument();
    expect(screen.getByText(/10:00 – 11:00 · Doggo Spa · \$400/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Agregar Corte a las 10:00" }));

    await waitFor(() => expect(onAdded).toHaveBeenCalled());
    expect(body).toEqual({
      bundle: "bundle-1",
      scheduled_start: "2030-03-05T16:00:00Z",
      slot_id: "slot-cut",
    });
  });

  it("usa el título que le pasen", async () => {
    withOptions([OPTION]);
    renderWithProviders(
      <ChainSuggestions appointmentId="appt-1" petName="Nala" title="Agregar otro servicio" />,
    );
    expect(await screen.findByText("Agregar otro servicio")).toBeInTheDocument();
  });

  it("si falla no llama a onAdded", async () => {
    withOptions([OPTION]);
    server.use(
      http.post(`${API}/appointments/appt-1/chain/`, () =>
        HttpResponse.json({ error: "Ese horario ya no está disponible." }, { status: 400 }),
      ),
    );
    const onAdded = vi.fn();
    const { user } = renderWithProviders(
      <ChainSuggestions appointmentId="appt-1" petName="Nala" onAdded={onAdded} />,
    );
    await user.click(await screen.findByRole("button", { name: /agregar corte/i }));
    await new Promise((r) => setTimeout(r, 50));
    expect(onAdded).not.toHaveBeenCalled();
  });
});
