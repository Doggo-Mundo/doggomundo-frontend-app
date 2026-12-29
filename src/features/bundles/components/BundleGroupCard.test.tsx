import { describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { screen, waitFor } from "@testing-library/react";
import { BundleGroupCard } from "./BundleGroupCard";
import { renderWithProviders } from "@/test/test-utils";
import { server } from "@/test/msw-server";
import { makeGroupInfo } from "@/features/bundles/test-fixtures";

const API = "http://localhost/api";

function inHours(h: number): string {
  return new Date(Date.now() + h * 3600_000).toISOString();
}

describe("BundleGroupCard", () => {
  it("lista los pasos ligados a cada cita y liga a reagendar el combo", () => {
    renderWithProviders(
      <BundleGroupCard appointmentId="appt-1" petId="pet-1" group={makeGroupInfo()} />,
    );
    const steps = screen.getByRole("list", { name: "Servicios del combo" });
    expect(steps).toHaveTextContent("Baño");
    expect(steps).toHaveTextContent("Corte");
    expect(screen.getByRole("link", { name: /corte/i })).toHaveAttribute(
      "href",
      "/my/appointments/appt-2",
    );
    expect(screen.getByRole("link", { name: /cambiar horario del combo/i })).toHaveAttribute(
      "href",
      "/book/bundle/bundle-1?reschedule=group-1&pet=pet-1",
    );
  });

  it("cancela el combo sin cargo fuera de la ventana", async () => {
    let body: unknown = null;
    server.use(
      http.post(`${API}/appointments/groups/group-1/cancel/`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({});
      }),
    );
    const { user } = renderWithProviders(
      <BundleGroupCard appointmentId="appt-1" petId="pet-1" group={makeGroupInfo()} />,
      { route: "/my/appointments/appt-1", path: "/my/appointments/:id" },
    );
    await user.click(screen.getByRole("button", { name: /cancelar combo/i }));
    expect(screen.getByText(/se cancelan los 2 servicios pendientes/i)).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: /cancelar combo/i }).at(-1)!);
    await waitFor(() => expect(body).toEqual({}));
  });

  it("dentro de la ventana avisa del cargo, lo acepta y no deja reagendar", async () => {
    let body: unknown = null;
    server.use(
      http.post(`${API}/appointments/groups/group-1/cancel/`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({});
      }),
    );
    const group = makeGroupInfo();
    group.steps = group.steps!.map((s, i) => ({
      ...s,
      scheduled_start: inHours(3 + i),
      scheduled_end: inHours(4 + i),
    }));
    const { user } = renderWithProviders(
      <BundleGroupCard appointmentId="appt-1" petId="pet-1" group={group} />,
      { route: "/my/appointments/appt-1", path: "/my/appointments/:id" },
    );
    expect(
      screen.queryByRole("link", { name: /cambiar horario del combo/i }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /cancelar combo/i }));
    expect(screen.getByText(/2 servicios del combo empiezan/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /acepto el cargo/i }));
    await waitFor(() => expect(body).toEqual({ acknowledge_penalty: true }));
  });

  it("sin pasos pendientes no ofrece acciones", () => {
    const group = makeGroupInfo();
    group.steps = group.steps!.map((s) => ({
      ...s,
      status: "completed" as const,
      status_display: "Completada",
    }));
    renderWithProviders(
      <BundleGroupCard appointmentId="appt-1" petId="pet-1" group={group} />,
    );
    expect(screen.queryByRole("button", { name: /cancelar combo/i })).not.toBeInTheDocument();
    expect(screen.getAllByText("Completada")).toHaveLength(2);
  });
});
