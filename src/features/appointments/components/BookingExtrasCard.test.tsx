import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { BookingExtrasCard } from "./BookingExtrasCard";
import { renderWithProviders } from "@/test/test-utils";
import type { BookingExtras } from "@/types/appointment";

const extras: BookingExtras = {
  order: "order-1",
  delivered: true,
  lines: [
    { description: "Kong Classic Rojo M", quantity: 2, line_total: "598.00", refunded_quantity: 1 },
  ],
};

describe("BookingExtrasCard", () => {
  it("lists the extras, delivery and the refund", () => {
    renderWithProviders(<BookingExtrasCard extras={extras} />);
    expect(screen.getByText("Extras de tu reserva")).toBeInTheDocument();
    expect(screen.getByText("2 × Kong Classic Rojo M")).toBeInTheDocument();
    expect(screen.getByText("Entregado")).toBeInTheDocument();
    expect(screen.getByText("Te reembolsamos 1 de 2")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ver el detalle del cobro/ })).toHaveAttribute(
      "href",
      "/my/orders/order-1",
    );
  });

  it("not delivered yet", () => {
    renderWithProviders(
      <BookingExtrasCard
        extras={{ ...extras, delivered: false, lines: [{ ...extras.lines[0], refunded_quantity: 0 }] }}
      />,
    );
    expect(screen.getByText("Te los entregamos en sucursal")).toBeInTheDocument();
    expect(screen.queryByText(/reembols/i)).toBeNull();
  });

  it("fully refunded line", () => {
    renderWithProviders(
      <BookingExtrasCard extras={{ ...extras, lines: [{ ...extras.lines[0], refunded_quantity: 2 }] }} />,
    );
    expect(screen.getByText("Te lo reembolsamos")).toBeInTheDocument();
  });

  it("nothing without extras", () => {
    const { container } = renderWithProviders(<BookingExtrasCard extras={null} />);
    expect(container.querySelector("[class]")).toBeNull();
  });
});
