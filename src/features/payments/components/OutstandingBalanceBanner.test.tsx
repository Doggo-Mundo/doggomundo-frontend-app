import { describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { screen } from "@testing-library/react";
import { OutstandingBalanceBanner } from "./OutstandingBalanceBanner";
import { server } from "@/test/msw-server";
import { renderWithProviders } from "@/test/test-utils";

const API = "http://localhost/api";

describe("OutstandingBalanceBanner", () => {
  it("renders the amount and a pay link when there is debt", async () => {
    server.use(
      http.get(`${API}/payments/outstanding/`, () =>
        HttpResponse.json({ total: "1250.00", appointments: [] }),
      ),
    );
    renderWithProviders(<OutstandingBalanceBanner context="booking" />);
    expect(await screen.findByRole("alert")).toHaveTextContent("1,250.00");
    expect(screen.getByRole("link", { name: "Pagar ahora" })).toHaveAttribute(
      "href",
      "/outstanding",
    );
    expect(screen.getByText(/nuevas reservas/)).toBeInTheDocument();
  });

  it("renders nothing without debt", async () => {
    const { container } = renderWithProviders(<OutstandingBalanceBanner />);
    await new Promise((r) => setTimeout(r, 20));
    expect(container).toBeEmptyDOMElement();
  });
});
