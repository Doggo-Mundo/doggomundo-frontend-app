import { describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { screen } from "@testing-library/react";
import { PetWeightCard } from "./PetWeightCard";
import { renderWithProviders } from "@/test/test-utils";
import { server } from "@/test/msw-server";

const API = "http://localhost/api";

describe("PetWeightCard", () => {
  it("no aparece sin pesadas", async () => {
    const { container } = renderWithProviders(<PetWeightCard petId="pet-1" petName="Nala" />);
    await new Promise((r) => setTimeout(r, 20));
    expect(container).toBeEmptyDOMElement();
  });

  it("muestra el peso actual, la gráfica y las últimas pesadas", async () => {
    server.use(
      http.get(`${API}/pets/pet-1/weights/`, () =>
        HttpResponse.json([
          {
            id: "w2",
            weight_kg: "12.40",
            measured_at: "2030-02-10T18:00:00Z",
            source: "STUDIO_SCALE",
            source_display: "Báscula del estudio",
          },
          {
            id: "w1",
            weight_kg: "11.00",
            measured_at: "2030-01-10T18:00:00Z",
            source: "CUSTOMER",
            source_display: "Capturado por el cliente",
          },
        ]),
      ),
    );
    renderWithProviders(<PetWeightCard petId="pet-1" petName="Nala" />);

    expect(
      await screen.findByText("Así ha cambiado el peso de Nala"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("12.4 kg").length).toBeGreaterThan(0);
    expect(
      screen.getByRole("img", { name: "Peso de Nala: de 11 kg a 12.4 kg" }),
    ).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Últimas pesadas" });
    expect(list).toHaveTextContent("Báscula del estudio");
    expect(list).toHaveTextContent("Capturado por el cliente");
  });

  it("con una sola pesada no dibuja la línea", async () => {
    server.use(
      http.get(`${API}/pets/pet-1/weights/`, () =>
        HttpResponse.json([
          {
            id: "w1",
            weight_kg: "8.00",
            measured_at: "2030-01-10T18:00:00Z",
            source: "VET",
            source_display: "Visita veterinaria",
          },
        ]),
      ),
    );
    renderWithProviders(<PetWeightCard petId="pet-1" petName="Nala" />);
    expect(await screen.findByText("Visita veterinaria", { exact: false })).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
