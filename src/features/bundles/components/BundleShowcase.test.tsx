import { describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { screen } from "@testing-library/react";
import { BundleShowcase } from "./BundleShowcase";
import { renderWithProviders } from "@/test/test-utils";
import { server } from "@/test/msw-server";
import { makeBundle } from "@/features/bundles/test-fixtures";

const API = "http://localhost/api";

describe("BundleShowcase", () => {
  it("no aparece si no hay combos", async () => {
    const { container } = renderWithProviders(<BundleShowcase />);
    // Espera a que la query resuelva (lista vacía por default).
    await new Promise((r) => setTimeout(r, 20));
    expect(container).toBeEmptyDOMElement();
  });

  it("lista los combos con duración, precio y liga a su reserva", async () => {
    server.use(
      http.get(`${API}/services/bundles/`, () =>
        HttpResponse.json([
          makeBundle(),
          makeBundle({
            id: "bundle-2",
            name: "Spa completo",
            price_from: "900.00",
            steps: makeBundle().steps.map((s, i) =>
              i === 1 ? { ...s, pricing_mode: "SIZE_COAT_MATRIX", price_is_from: true } : s,
            ),
          }),
        ]),
      ),
    );
    renderWithProviders(<BundleShowcase />);

    expect(await screen.findByText("Reserva fácil")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /baño \+ corte/i });
    expect(link).toHaveAttribute("href", "/book/bundle/bundle-1");
    expect(link).toHaveTextContent("Baño → Corte");
    expect(link).toHaveTextContent("105 min · $650");
    expect(screen.getByRole("link", { name: /spa completo/i })).toHaveTextContent(
      "Desde $900",
    );
    // Una sola sucursal: no se repite el nombre.
    expect(screen.queryByText("Doggo Mundo Polanco")).not.toBeInTheDocument();
  });
});
