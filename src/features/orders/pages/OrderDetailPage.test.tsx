import { describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { screen } from "@testing-library/react";
import { OrderDetailPage } from "./OrderDetailPage";
import { server } from "@/test/msw-server";
import { renderWithProviders } from "@/test/test-utils";
import { makeOrderListItem } from "@/test/fixtures";
import type { Order } from "@/types/order";

const API = "http://localhost/api";

function order(overrides: Partial<Order> = {}): Order {
  return {
    ...makeOrderListItem({ total: "649.00", charged_total_mxn: "649.00" }),
    subtotal: "559.48",
    discounts_total: "0.00",
    tax_total: "89.52",
    notes: "",
    updated_at: "2026-12-01T16:47:00Z",
    lines: [],
    ...overrides,
  } as Order;
}

describe("OrderDetailPage — totales", () => {
  it("shows the final price with an 'IVA incluido' note, not subtotal + taxes", async () => {
    server.use(
      http.get(`${API}/orders/order-1/`, () => HttpResponse.json(order())),
      http.get(`${API}/pets/`, () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    renderWithProviders(<OrderDetailPage />, {
      route: "/my/orders/order-1",
      path: "/my/orders/:id",
    });

    expect(await screen.findByText("Incluye IVA de $89.52")).toBeInTheDocument();
    expect(screen.queryByText("Subtotal")).toBeNull();
    expect(screen.queryByText("Impuestos")).toBeNull();
  });

  it("omits the note for orders without IVA", async () => {
    server.use(
      http.get(`${API}/orders/order-1/`, () =>
        HttpResponse.json(order({ tax_total: "0.00", subtotal: "649.00" })),
      ),
      http.get(`${API}/pets/`, () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    renderWithProviders(<OrderDetailPage />, {
      route: "/my/orders/order-1",
      path: "/my/orders/:id",
    });
    expect(await screen.findByText("Totales")).toBeInTheDocument();
    expect(screen.queryByText(/Incluye IVA/)).toBeNull();
  });
});


describe("OrderDetailPage — reembolsos", () => {
  function renderOrder(o: Order) {
    server.use(
      http.get(`${API}/orders/order-1/`, () => HttpResponse.json(o)),
      http.get(`${API}/pets/`, () =>
        HttpResponse.json({ count: 0, next: null, previous: null, results: [] }),
      ),
    );
    renderWithProviders(<OrderDetailPage />, {
      route: "/my/orders/order-1",
      path: "/my/orders/:id",
    });
  }

  const kong = {
    id: "l2",
    line_type: "product",
    service: null,
    service_name: null,
    product: "p1",
    product_name: "Kong Classic Rojo M",
    description_snapshot: "Kong Classic Rojo M",
    quantity: "2",
    unit_price: "299.00",
    line_total: "598.00",
    covered_by_membership: false,
  } as Order["lines"][number];

  it("marks the refunded line and shows what was given back", async () => {
    renderOrder(order({
      status: "paid",
      total: "948.00",
      charged_total_mxn: "948.00",
      refunded_total_mxn: "299.00",
      lines: [{ ...kong, refunded_quantity: "1.000", refunded_amount: "299.00" }],
    }));
    expect(await screen.findByText("Te reembolsamos 1 de 2 · $299.00")).toBeInTheDocument();
    expect(screen.getByText("Te reembolsamos").nextSibling).toHaveTextContent("-$299.00");
    expect(screen.getByText("Pagado neto").nextSibling).toHaveTextContent("$649.00");
  });

  it("nothing about refunds when there are none", async () => {
    renderOrder(order({ lines: [kong], refunded_total_mxn: "0.00" }));
    expect(await screen.findByText("Totales")).toBeInTheDocument();
    expect(screen.queryByText(/reembolsamos/i)).toBeNull();
  });
});
