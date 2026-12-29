import { describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { screen, waitFor } from "@testing-library/react";
import { BundleBookingPage } from "./BundleBookingPage";
import { renderWithProviders } from "@/test/test-utils";
import { server } from "@/test/msw-server";
import { makeAppointment, makePetListItem } from "@/test/fixtures";
import { makeBundle, makeChains } from "@/features/bundles/test-fixtures";

vi.mock("@/features/payments/stripe-enabled", () => ({ stripeEnabled: () => false }));

const API = "http://localhost/api";

function setup(pets = [makePetListItem()]) {
  server.use(
    http.get(`${API}/services/bundles/`, () => HttpResponse.json([makeBundle()])),
    http.get(`${API}/pets/`, () =>
      HttpResponse.json({ count: pets.length, next: null, previous: null, results: pets }),
    ),
    http.get(`${API}/appointments/bundles/bundle-1/availability/`, () =>
      HttpResponse.json(makeChains()),
    ),
  );
}

function bookedGroup() {
  return {
    id: "group-1",
    bundle: "bundle-1",
    name_snapshot: "Baño + Corte",
    pet: "pet-1",
    pet_name: "Nala",
    created_at: "2030-01-01T00:00:00Z",
    appointments: [
      makeAppointment({
        id: "appt-1",
        scheduled_start: "2030-03-05T15:00:00Z",
        scheduled_end: "2030-03-05T15:45:00Z",
      }),
      makeAppointment({
        id: "appt-2",
        scheduled_start: "2030-03-05T15:45:00Z",
        scheduled_end: "2030-03-05T16:45:00Z",
      }),
    ],
  };
}

const ROUTE = { route: "/book/bundle/bundle-1", path: "/book/bundle/:id" };

describe("BundleBookingPage", () => {
  it("con una sola mascota va directo a horarios y reserva el combo", async () => {
    setup();
    let body: unknown = null;
    server.use(
      http.post(`${API}/appointments/bundles/bundle-1/book/`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(bookedGroup(), { status: 201 });
      }),
    );
    const { user } = renderWithProviders(<BundleBookingPage />, ROUTE);

    expect(await screen.findByRole("heading", { name: "Baño + Corte" })).toBeInTheDocument();
    expect(screen.queryByText("¿Para quién?")).not.toBeInTheDocument();

    await user.click(await screen.findByRole("button", { name: "09:00 – 10:45" }));
    expect(screen.getByText("Resumen")).toBeInTheDocument();
    expect(screen.getByText("$250")).toBeInTheDocument();
    expect(screen.getByText("$400")).toBeInTheDocument();
    expect(screen.getByText("$650")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reservar combo" }));
    expect(await screen.findByText("¡Listo!")).toBeInTheDocument();
    expect(body).toEqual({
      pet: "pet-1",
      steps: [
        { scheduled_start: "2030-03-05T15:00:00Z", slot_id: "slot-bath" },
        { scheduled_start: "2030-03-05T15:45:00Z", slot_id: "slot-cut" },
      ],
    });
  });

  it("con varias mascotas pide elegir una antes de mostrar horarios", async () => {
    setup([makePetListItem(), makePetListItem({ id: "pet-2", name: "Rocco" })]);
    const { user } = renderWithProviders(<BundleBookingPage />, ROUTE);

    expect(await screen.findByText("¿Para quién?")).toBeInTheDocument();
    expect(screen.queryByText("¿Cuándo?")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /rocco/i }));
    expect(await screen.findByRole("button", { name: "09:00 – 10:45" })).toBeInTheDocument();
  });

  it("muestra por qué falló un paso y vuelve a pedir horario", async () => {
    setup();
    server.use(
      http.post(`${API}/appointments/bundles/bundle-1/book/`, () =>
        HttpResponse.json(
          {
            steps: ["No pudimos reservar Corte del combo. Ese horario ya no está disponible."],
            step: 1,
            errors: {},
          },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderWithProviders(<BundleBookingPage />, ROUTE);
    await user.click(await screen.findByRole("button", { name: "09:00 – 10:45" }));
    await user.click(screen.getByRole("button", { name: "Reservar combo" }));

    expect(
      await screen.findByText(/no pudimos reservar corte del combo/i),
    ).toBeInTheDocument();
    expect(screen.queryByText("Resumen")).not.toBeInTheDocument();
  });

  it("pide completar el perfil si falta peso o pelo", async () => {
    setup();
    server.use(
      http.get(`${API}/appointments/bundles/bundle-1/availability/`, () =>
        HttpResponse.json(
          { error: "Falta el peso", code: "pet_missing_data", missing: ["weight"] },
          { status: 400 },
        ),
      ),
    );
    renderWithProviders(<BundleBookingPage />, ROUTE);
    const link = await screen.findByRole("link", { name: "Completar perfil" });
    expect(link).toHaveAttribute("href", "/pets/pet-1/edit");
  });

  it("al reagendar manda el horario nuevo al combo reservado", async () => {
    setup([makePetListItem(), makePetListItem({ id: "pet-2", name: "Rocco" })]);
    let body: unknown = null;
    server.use(
      http.post(`${API}/appointments/groups/group-1/reschedule/`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(bookedGroup(), { status: 201 });
      }),
    );
    const { user } = renderWithProviders(<BundleBookingPage />, {
      route: "/book/bundle/bundle-1?reschedule=group-1&pet=pet-1",
      path: "/book/bundle/:id",
    });

    expect(await screen.findByText("Cambiar horario del combo")).toBeInTheDocument();
    // La mascota no cambia al reagendar.
    expect(screen.queryByText("¿Para quién?")).not.toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "09:00 – 10:45" }));
    await user.click(screen.getByRole("button", { name: "Cambiar horario" }));

    await waitFor(() => expect(screen.getByText(/cambiamos el horario/i)).toBeInTheDocument());
    expect(body).toEqual({
      steps: [
        { scheduled_start: "2030-03-05T15:00:00Z", slot_id: "slot-bath" },
        { scheduled_start: "2030-03-05T15:45:00Z", slot_id: "slot-cut" },
      ],
    });
  });

  it("después de reservar ofrece el mismo combo a las otras mascotas sin encimarlas", async () => {
    setup([
      makePetListItem(),
      makePetListItem({ id: "pet-2", name: "Rocco" }),
      makePetListItem({ id: "pet-3", name: "Luna" }),
    ]);
    const bodies: unknown[] = [];
    server.use(
      http.post(`${API}/appointments/bundles/bundle-1/book/`, async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(bookedGroup(), { status: 201 });
      }),
    );
    const { user } = renderWithProviders(<BundleBookingPage />, ROUTE);
    await user.click(await screen.findByRole("button", { name: /nala/i }));
    await user.click(await screen.findByRole("button", { name: "09:00 – 10:45" }));
    await user.click(screen.getByRole("button", { name: "Reservar combo" }));

    expect(await screen.findByText("¿Aprovechas la visita?")).toBeInTheDocument();
    // Una sola cadena libre: se sugiere a una mascota, no a las dos en el
    // mismo carril y horario.
    const offers = screen.getAllByRole("button", { name: /reservar baño \+ corte para/i });
    expect(offers).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /reservar los/i })).not.toBeInTheDocument();

    await user.click(offers[0]);
    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]).toMatchObject({ pet: "pet-2" });
  });

  it("avisa si el combo ya no está disponible", async () => {
    setup();
    server.use(http.get(`${API}/services/bundles/`, () => HttpResponse.json([])));
    renderWithProviders(<BundleBookingPage />, ROUTE);
    expect(
      await screen.findByText("Este combo ya no está disponible"),
    ).toBeInTheDocument();
  });
});
