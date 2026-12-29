import { useMemo } from "react";
import { CalendarPlus, Crown, PawPrint, ShoppingBag, Sun } from "lucide-react";
import { toZonedTime } from "date-fns-tz";
import { OnboardingBanner } from "@/features/pets/components/OnboardingBanner";
import { OutstandingBalanceBanner } from "@/features/payments/components/OutstandingBalanceBanner";
import { NextAppointmentHero } from "@/features/home/components/NextAppointmentHero";
import { PetShowcase } from "@/features/home/components/PetShowcase";
import { FirstPetDialog } from "@/features/home/components/FirstPetDialog";
import { BundleShowcase } from "@/features/bundles/components/BundleShowcase";
import {
  QuickActionTile,
  type QuickActionVariant,
} from "@/features/home/components/QuickActionTile";
import { findNextUpcoming } from "@/features/appointments/lib/filter";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { Card, CardContent } from "@/components/ui/card";
import { Mascot } from "@/components/brand/Mascot";
import { TIMEZONE } from "@/lib/format-date";
import { DAYCARE_ENABLED, SHOP_ENABLED } from "@/lib/features";
import { usePets } from "@/api/hooks/use-pets";
import { useMyAppointments } from "@/api/hooks/use-appointments";
import { usePlans as useDaycarePlans } from "@/api/hooks/use-daycare";
import { useMembershipPlans } from "@/api/hooks/use-memberships";
import { useAuthStore } from "@/stores/auth-store";

interface QuickAction {
  id: string;
  to: string;
  label: string;
  description: string;
  icon: typeof CalendarPlus;
  variant: QuickActionVariant;
}

const ALL_QUICK_ACTIONS: QuickAction[] = [
  {
    id: "book",
    to: "/book",
    label: "Reservar",
    description: "Agenda un servicio",
    icon: CalendarPlus,
    variant: "primary",
  },
  {
    id: "daycare",
    to: "/daycare",
    label: "Day Care",
    description: "Día completo de cuidados",
    icon: Sun,
    variant: "sun",
  },
  {
    id: "pets",
    to: "/pets",
    label: "Mis Doggos",
    description: "Gestiona sus perfiles",
    icon: PawPrint,
    variant: "amber",
  },
  {
    id: "memberships",
    to: "/memberships",
    label: "Membresías",
    description: "Ahorra con un plan",
    icon: Crown,
    variant: "gold",
  },
  {
    id: "shop",
    to: "/shop",
    label: "Tienda",
    description: "Productos curados",
    icon: ShoppingBag,
    variant: "neutral",
  },
];

const QUICK_ACTIONS_BASE = ALL_QUICK_ACTIONS.filter(
  (a) => SHOP_ENABLED || a.id !== "shop",
);

function greetingForHour(hour: number): string {
  if (hour < 12) return "Buenos días";
  if (hour < 19) return "Buenas tardes";
  return "Buenas noches";
}

export function HomePage() {
  const user = useAuthStore((s) => s.user);
  const { data: pets, isLoading: petsLoading } = usePets();
  const { data: appointments, isLoading: appointmentsLoading } =
    useMyAppointments();
  const daycarePlans = useDaycarePlans();
  const membershipPlans = useMembershipPlans();

  const greeting = useMemo(() => {
    const mxHour = toZonedTime(new Date(), TIMEZONE).getHours();
    return greetingForHour(mxHour);
  }, []);

  // Hide the Day Care and Memberships quick actions when we KNOW
  // the catalog is empty (loaded, zero results). Loading or error
  // states keep the tile visible to avoid layout jumps and to let
  // the customer try — the landing page has its own empty state
  // that orients them. Data-driven en lugar de env var: cuando el
  // equipo dé de alta el primer plan, la sección aparece sin
  // redeploy.
  const daycareCatalogEmpty =
    !daycarePlans.isLoading
    && !daycarePlans.isError
    && (daycarePlans.data?.results.length ?? 0) === 0;
  const membershipsCatalogEmpty =
    !membershipPlans.isLoading
    && !membershipPlans.isError
    && (membershipPlans.data?.length ?? 0) === 0;
  const quickActions = useMemo(
    () =>
      QUICK_ACTIONS_BASE.filter((a) => {
        // Env flag toma precedencia — el módulo puede no estar
        // operativo aún aunque el backend tenga planes cargados.
        if (a.id === "daycare") return DAYCARE_ENABLED && !daycareCatalogEmpty;
        if (a.id === "memberships") return !membershipsCatalogEmpty;
        return true;
      }),
    [daycareCatalogEmpty, membershipsCatalogEmpty],
  );

  const nextAppointment = useMemo(
    () => findNextUpcoming(appointments?.results ?? []),
    [appointments],
  );

  const nextPet = useMemo(() => {
    if (!nextAppointment?.pet) return null;
    return pets?.results.find((p) => p.id === nextAppointment.pet) ?? null;
  }, [nextAppointment, pets]);

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-4">
        {user && (
          <UserAvatar
            name={user.full_name || user.first_name || "?"}
            photo={user.photo}
            size="md"
          />
        )}
        <div className="min-w-0 flex-1 space-y-0.5">
          <h1 className="truncate text-3xl font-bold text-primary">
            {greeting}
            {user ? `, ${user.first_name}` : ""}
          </h1>
          <p className="text-sm text-muted-foreground">
            ¿Qué haremos hoy por tu Doggo?
          </p>
        </div>
      </header>

      {/* F-G.2: sin mascotas → pop-up (bloqueo suave) invitando a
          registrar la primera. `pets === undefined` mientras carga,
          así evitamos el flash en el primer render. */}
      <FirstPetDialog open={Boolean(pets && pets.results.length === 0)} />

      <OutstandingBalanceBanner />

      {pets && <OnboardingBanner pets={pets.results} />}

      {appointmentsLoading ? (
        <Card>
          <CardContent className="py-5">
            <div className="mx-auto h-4 w-2/3 animate-pulse rounded bg-muted" />
          </CardContent>
        </Card>
      ) : nextAppointment ? (
        <NextAppointmentHero
          appointment={nextAppointment}
          pet={nextPet}
        />
      ) : (
        <Card className="bg-surface-soft">
          <CardContent className="flex items-center gap-4 py-2">
            <Mascot className="dm-tilt h-20 w-16 shrink-0" />
            <p className="text-sm text-muted-foreground">
              Aún no tienes citas próximas. Reserva una y te la mostramos aquí.
            </p>
          </CardContent>
        </Card>
      )}

      <BundleShowcase />

      {petsLoading ? (
        // Skeleton avatars while the pet list loads. Same width /
        // spacing as PetShowcase so the layout doesn't shift when
        // the real content swaps in.
        <section className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Tus Doggos
          </p>
          <div className="flex gap-3 overflow-x-auto">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-32 w-28 shrink-0 animate-pulse rounded-lg bg-muted"
              />
            ))}
          </div>
        </section>
      ) : pets && pets.results.length > 0 ? (
        <PetShowcase
          pets={pets.results}
          appointments={appointments?.results ?? []}
        />
      ) : null}

      <section className="space-y-2">
        <h2 className="font-sans text-xs font-bold uppercase tracking-[2px] text-brand-indigo-1">
          Accesos rápidos
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {quickActions.map((a) => (
            <QuickActionTile key={a.to} {...a} />
          ))}
        </div>
      </section>
    </div>
  );
}
