import { describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { screen } from "@testing-library/react";
import { OutstandingProfileLink } from "./OutstandingProfileLink";
import { server } from "@/test/msw-server";
import { renderWithProviders } from "@/test/test-utils";

const API = "http://localhost/api";

describe("OutstandingProfileLink", () => {
  it("links to the outstanding page with the amount when there is debt", async () => {
    server.use(
      http.get(`${API}/payments/outstanding/`, () =>
        HttpResponse.json({ total: "300.00", appointments: [] }),
      ),
    );
    renderWithProviders(<OutstandingProfileLink />);
    const link = await screen.findByRole("link", { name: /Pagos pendientes/ });
    expect(link).toHaveAttribute("href", "/outstanding");
    expect(link).toHaveTextContent("300.00");
  });

  it("renders nothing without debt", async () => {
    const { container } = renderWithProviders(<OutstandingProfileLink />);
    await new Promise((r) => setTimeout(r, 20));
    expect(container).toBeEmptyDOMElement();
  });
});
