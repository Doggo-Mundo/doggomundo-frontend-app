import { useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { PawPrint } from "lucide-react";
import { api } from "@/api/client";
import { bundleKeys, useBookBundle } from "@/api/hooks/use-bundles";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormErrors } from "@/components/shared/FormErrors";
import { bundleApiError } from "@/features/bundles/lib/bundle-text";
import { formatTime, toLocalDateISO } from "@/lib/format-date";
import type {
  BookingBundle,
  BundleAvailabilityResponse,
  BundleChain,
  BundleChainStep,
} from "@/types/bundle";
import type { PetListItem } from "@/types/pet";

interface Props {
  bundle: BookingBundle;
  /** Inicio del combo recién reservado (se buscan cadenas cercanas). */
  bookedStart: string;
  /** Mascotas a las que todavía no se les reservó el combo. */
  pets: PetListItem[];
  /** Tarjeta con la que se garantizó el combo recién reservado. */
  paymentMethodId?: string;
  onBooked: (petId: string) => void;
}

interface Suggestion {
  pet: PetListItem;
  chain: BundleChain;
}

function lane(s: BundleChainStep): string {
  return `${s.resource ?? ""}|${s.staff_user ?? ""}`;
}

function overlaps(a: BundleChainStep, b: BundleChainStep): boolean {
  return new Date(a.start) < new Date(b.end) && new Date(b.start) < new Date(a.end);
}

/**
 * "¿Aprovechas la visita?" para combos: el mismo combo para las otras
 * mascotas de la cuenta, en la cadena más cercana al combo recién
 * reservado (mismo día y sucursal). Dos sugerencias nunca comparten
 * carril a la misma hora.
 */
export function BundleFollowUps({
  bundle,
  bookedStart,
  pets,
  paymentMethodId,
  onBooked,
}: Props) {
  const date = toLocalDateISO(new Date(bookedStart));
  const book = useBookBundle(bundle.id);
  const [error, setError] = useState<string | null>(null);
  const [bookingAll, setBookingAll] = useState(false);

  const queries = useQueries({
    queries: pets.map((pet) => ({
      queryKey: bundleKeys.availability(bundle.id, date, pet.id),
      queryFn: () =>
        api
          .get<BundleAvailabilityResponse>(
            `/appointments/bundles/${bundle.id}/availability/`,
            { params: { date, pet: pet.id } },
          )
          .then((r) => r.data),
      staleTime: 30 * 1000,
      retry: false,
    })),
  });

  const suggestions = useMemo(() => {
    const bookedT = new Date(bookedStart).getTime();
    const taken: BundleChainStep[] = [];
    const result: Suggestion[] = [];
    pets.forEach((pet, i) => {
      const chains = [...(queries[i]?.data?.chains ?? [])].sort(
        (a, b) =>
          Math.abs(new Date(a.start).getTime() - bookedT) -
          Math.abs(new Date(b.start).getTime() - bookedT),
      );
      const pick = chains.find((c) =>
        c.steps.every(
          (s) => !taken.some((t) => lane(t) === lane(s) && overlaps(t, s)),
        ),
      );
      if (pick) {
        taken.push(...pick.steps);
        result.push({ pet, chain: pick });
      }
    });
    return result;
  }, [queries, pets, bookedStart]);

  if (suggestions.length === 0) return null;

  async function bookOne(s: Suggestion) {
    await book.mutateAsync({
      pet: s.pet.id,
      steps: s.chain.steps.map((step) => ({
        scheduled_start: step.start,
        slot_id: step.slot_id,
      })),
      stripe_payment_method_id: paymentMethodId,
    });
    onBooked(s.pet.id);
  }

  async function handleOne(s: Suggestion) {
    setError(null);
    try {
      await bookOne(s);
    } catch (err) {
      setError(bundleApiError(err, "No pudimos reservar el combo. Intenta de nuevo."));
    }
  }

  async function handleAll() {
    setError(null);
    setBookingAll(true);
    try {
      // Una por una: si una falla, las anteriores quedan reservadas.
      for (const s of suggestions) await bookOne(s);
    } catch (err) {
      setError(bundleApiError(err, "No pudimos reservar el combo. Intenta de nuevo."));
    } finally {
      setBookingAll(false);
    }
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-base">¿Aprovechas la visita?</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 pt-0 text-sm">
        <p className="text-xs text-muted-foreground">
          {bundle.name} también para tus otros Doggos:
        </p>
        {suggestions.map((s) => (
          <div key={s.pet.id} className="flex items-center gap-3">
            <PawPrint className="h-4 w-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{s.pet.name}</p>
              <p className="text-xs text-muted-foreground">
                {formatTime(s.chain.start)} – {formatTime(s.chain.end)}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleOne(s)}
              disabled={book.isPending}
              aria-label={`Reservar ${bundle.name} para ${s.pet.name}`}
            >
              Reservar
            </Button>
          </div>
        ))}
        {suggestions.length > 1 && (
          <Button className="w-full" onClick={handleAll} disabled={book.isPending}>
            {bookingAll ? "Reservando…" : `Reservar los ${suggestions.length} combos`}
          </Button>
        )}
        <FormErrors message={error ?? undefined} />
      </CardContent>
    </Card>
  );
}
