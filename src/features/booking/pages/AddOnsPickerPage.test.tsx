import { beforeEach, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AddOnsPickerPage } from "./AddOnsPickerPage";
import { useBookingFlowStore } from "@/stores/booking-flow-store";
import { server } from "@/test/msw-server";
import { renderWithProviders } from "@/test/test-utils";
import { makeProduct } from "@/test/fixtures";

const API = "http://localhost/api";

function seed(addons = useBookingFlowStore.getState().addons) {
  useBookingFlowStore.setState({
    businessUnitCode: "GROOMING",
    location: {
      id: "loc-carso",
      name: "Carso Palmas",
      address: "",
      businessUnitId: "bu-1",
      businessUnitName: "Lavado",
    },
    pet: { id: "pet-1", name: "Nala" },
    addons,
  });
}

describe("AddOnsPickerPage", () => {
  beforeEach(() => {
    useBookingFlowStore.getState().reset();
  });

  it("asks only for products available at the booking's location", async () => {
    let query: URLSearchParams | null = null;
    server.use(
      http.get(`${API}/retail/products/`, ({ request }) => {
        query = new URL(request.url).searchParams;
        return HttpResponse.json([
          makeProduct({ id: "p1", name: "Shampoo", is_addon_offering: true, max_available: 2 }),
        ]);
      }),
    );
    seed([]);
    renderWithProviders(<AddOnsPickerPage />, { route: "/book/addons" });

    expect(await screen.findByText("Shampoo")).toBeInTheDocument();
    expect(query!.get("addons_only")).toBe("true");
    expect(query!.get("location")).toBe("loc-carso");
  });

  it("caps the quantity at what the location has", async () => {
    server.use(
      http.get(`${API}/retail/products/`, () =>
        HttpResponse.json([
          makeProduct({ id: "p1", name: "Shampoo", is_addon_offering: true, max_available: 2 }),
        ]),
      ),
    );
    seed([]);
    renderWithProviders(<AddOnsPickerPage />, { route: "/book/addons" });

    await userEvent.click(await screen.findByRole("button", { name: "Agregar Shampoo" }));
    const plus = screen.getByRole("button", { name: "Aumentar cantidad" });
    await userEvent.click(plus);
    expect(plus).toBeDisabled();
    expect(useBookingFlowStore.getState().addons[0].quantity).toBe(2);
  });

  it("drops or trims add-ons picked before that this location can't cover", async () => {
    server.use(
      http.get(`${API}/retail/products/`, () =>
        HttpResponse.json([
          makeProduct({ id: "p1", name: "Shampoo", is_addon_offering: true, max_available: 1 }),
        ]),
      ),
    );
    seed([
      { productId: "p1", name: "Shampoo", price: "250.00", photo: null, quantity: 3 },
      { productId: "p-gone", name: "Cepillo", price: "349.00", photo: null, quantity: 1 },
    ]);
    renderWithProviders(<AddOnsPickerPage />, { route: "/book/addons" });

    await waitFor(() =>
      expect(useBookingFlowStore.getState().addons).toEqual([
        { productId: "p1", name: "Shampoo", price: "250.00", photo: null, quantity: 1 },
      ]),
    );
  });
});
