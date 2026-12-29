import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import axios from "axios";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import { Clock, MapPin, PawPrint, Zap } from "lucide-react";
import { api } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/shared/EmptyState";
import { FormErrors } from "@/components/shared/FormErrors";
import { LoadingState } from "@/components/shared/LoadingState";
import { SuccessCheckmark } from "@/components/shared/SuccessCheckmark";
import { EmptyCalendarIllustration } from "@/components/shared/illustrations/EmptyCalendarIllustration";
import { BackLink } from "@/features/pets/components/BackLink";
import { WeekStrip } from "@/features/booking/components/WeekStrip";
import { BundleFollowUps } from "@/features/bundles/components/BundleFollowUps";
import {
  PaymentSection,
  type PaymentSectionHandle,
} from "@/features/booking/components/PaymentSection";
import { StripeInlineError } from "@/features/booking/components/payment-section-errors";
import { stripeEnabled } from "@/features/payments/stripe-enabled";
import { OutstandingBalanceBanner } from "@/features/payments/components/OutstandingBalanceBanner";
import {
  hasOutstandingBalance,
  outstandingBalanceKey,
  useOutstandingBalance,
} from "@/api/hooks/use-payments";
import {
  useBookBundle,
  useBundleAvailability,
  useBundles,
  useRescheduleBundle,
} from "@/api/hooks/use-bundles";
import { usePets } from "@/api/hooks/use-pets";
import {
  bundleApiError,
  bundleStepsLabel,
  isOutstandingBalanceError,
} from "@/features/bundles/lib/bundle-text";
import {
  CANCELLATION_WINDOW_HOURS,
  formatLongDate,
  formatTime,
  isWithinCancellationWindow,
  toLocalDateISO,
} from "@/lib/format-date";
import { cn } from "@/lib/utils";
import type { AvailabilityErrorBody } from "@/types/appointment";
import type { AppointmentGroup, BookingBundle, BundleChain } from "@/types/bundle";
import type { GroomingQuote } from "@/types/grooming-quote";

function money(n: number): string {
  return `$${n.toLocaleString("es-MX")}`;
}

function availabilityError(err: unknown): AvailabilityErrorBody | null {
  if (!axios.isAxiosError(err)) return null;
  const data = err.response?.data;
  return data && typeof data === "object" ? (data as AvailabilityErrorBody) : null;
}

/**
 * Precio de cada paso para la mascota: con calculadora de grooming, su
 * cotización (misma caché que `useGroomingQuote`); si no, el del servicio.
 * `null` mientras la cotización carga o si falla.
 */
function useStepPrices(bundle: BookingBundle | undefined, petId: string | null) {
  const steps = bundle?.steps ?? [];
  const quotes = useQueries({
    queries: steps.map((step) => {
      const params = { service: step.service, pet: petId ?? "" };
      return {
        queryKey: ["grooming-quote", params],
        queryFn: () =>
          api
            .get<GroomingQuote>("/services/grooming/quote/", { params })
            .then((r) => r.data),
        enabled: step.pricing_mode === "SIZE_COAT_MATRIX" && !!petId,
        retry: false,
      };
    }),
  });
  return steps.map((step, i) => {
    if (step.pricing_mode !== "SIZE_COAT_MATRIX") return Number(step.price);
    const quote = quotes[i]?.data;
    return quote ? Number(quote.price) : null;
  });
}

export function BundleBookingPage() {
  const { id = "" } = useParams<{ id: string }>();
  const [search] = useSearchParams();
  // Reagendar: `?reschedule=<combo reservado>&pet=<mascota>`. La mascota
  // no cambia y la tarjeta es la que ya garantiza el combo.
  const rescheduleGroupId = search.get("reschedule");
  const isReschedule = Boolean(rescheduleGroupId);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: bundles, isLoading: bundlesLoading } = useBundles();
  const bundle = bundles?.find((b) => b.id === id);
  const { data: petsData } = usePets();
  const pets = petsData?.results ?? [];

  const [pickedPetId, setPickedPetId] = useState<string | null>(search.get("pet"));
  // Con una sola mascota se elige sola.
  const petId = pickedPetId ?? (pets.length === 1 ? pets[0].id : null);
  const pet = pets.find((p) => p.id === petId) ?? null;

  const [date, setDate] = useState(() => toLocalDateISO(new Date()));
  const [chain, setChain] = useState<BundleChain | null>(null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [booked, setBooked] = useState<AppointmentGroup | null>(null);
  // Para sugerir el mismo combo a las otras mascotas con la misma tarjeta.
  const [bookedPaymentMethod, setBookedPaymentMethod] = useState<string | undefined>();
  const [bookedPets, setBookedPets] = useState<Set<string>>(() => new Set());

  const availability = useBundleAvailability(bundle ? id : null, date, petId);
  const availErr = availability.isError ? availabilityError(availability.error) : null;
  const prices = useStepPrices(bundle, petId);

  const outstanding = useOutstandingBalance();
  const blockedByDebt = !isReschedule && hasOutstandingBalance(outstanding.data);
  const paymentRef = useRef<PaymentSectionHandle | null>(null);
  const paymentEnabled = stripeEnabled() && !isReschedule;

  const book = useBookBundle(id);
  const reschedule = useRescheduleBundle(rescheduleGroupId ?? "");
  const pending = book.isPending || reschedule.isPending;

  const total = useMemo(() => {
    if (prices.some((p) => p === null)) return null;
    return prices.reduce<number>((acc, p) => acc + (p ?? 0), 0);
  }, [prices]);

  if (bundlesLoading) {
    return (
      <div className="space-y-4">
        <BackLink to="/" label="Inicio" />
        <LoadingState rows={3} />
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="space-y-4">
        <BackLink to="/" label="Inicio" />
        <EmptyState
          title="Este combo ya no está disponible"
          description={
            isReschedule
              ? "Puedes cancelar tu combo y reservar los servicios por separado."
              : "Reserva los servicios por separado desde Reservar."
          }
          action={
            <Button asChild variant="outline">
              <Link to="/book">Reservar</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (booked) {
    const first = booked.appointments[0];
    const otherPets = isReschedule
      ? []
      : pets.filter(
          (p) => p.is_active && p.id !== booked.pet && !bookedPets.has(p.id),
        );
    return (
      <div
        className="flex min-h-[60vh] flex-col items-center justify-center gap-6 py-8"
        role="status"
        aria-live="polite"
      >
        <SuccessCheckmark />
        <div className="text-center">
          <h2 className="text-2xl font-semibold">¡Listo!</h2>
          <p className="mt-1 max-w-xs text-sm text-muted-foreground">
            {isReschedule
              ? `Cambiamos el horario de tu ${booked.name_snapshot}.`
              : `Tu ${booked.name_snapshot} quedó agendado. Te esperamos.`}
          </p>
        </div>
        <Card className="w-full max-w-sm">
          <CardContent className="space-y-1 py-3 text-sm">
            {booked.appointments.map((a) => (
              <p key={a.id}>
                <span className="font-medium">
                  {formatTime(a.scheduled_start)} – {formatTime(a.scheduled_end)}
                </span>{" "}
                · {a.items[0]?.service_name ?? a.business_unit_name}
              </p>
            ))}
          </CardContent>
        </Card>
        {first && otherPets.length > 0 && (
          <div className="w-full max-w-sm">
            <BundleFollowUps
              bundle={bundle}
              bookedStart={first.scheduled_start}
              pets={otherPets}
              paymentMethodId={bookedPaymentMethod}
              onBooked={(petId) =>
                setBookedPets((prev) => new Set(prev).add(petId))
              }
            />
          </div>
        )}
        <Button
          variant={otherPets.length > 0 ? "outline" : "default"}
          onClick={() =>
            navigate(first ? `/my/appointments/${first.id}` : "/my/appointments", {
              replace: true,
            })
          }
        >
          Ver mi combo
        </Button>
      </div>
    );
  }

  async function handleConfirm() {
    if (!chain || !petId || blockedByDebt) return;
    setError(null);
    const steps = chain.steps.map((s) => ({
      scheduled_start: s.start,
      slot_id: s.slot_id,
    }));
    let paymentMethodId: string | undefined;
    if (paymentEnabled) {
      try {
        paymentMethodId = await paymentRef.current?.confirm();
      } catch (err) {
        // Los errores de Stripe ya se ven dentro del formulario de la tarjeta.
        if (err instanceof StripeInlineError) return;
        setError(err instanceof Error ? err.message : "Error al confirmar la tarjeta.");
        return;
      }
    }
    try {
      const group = isReschedule
        ? await reschedule.mutateAsync({ steps, notes: notes || undefined })
        : await book.mutateAsync({
            pet: petId,
            steps,
            notes: notes || undefined,
            stripe_payment_method_id: paymentMethodId,
          });
      setBookedPaymentMethod(paymentMethodId);
      setBooked(group);
    } catch (err) {
      if (isOutstandingBalanceError(err)) {
        qc.invalidateQueries({ queryKey: outstandingBalanceKey });
      }
      // Un paso ya no estaba libre: se vuelve a pedir la disponibilidad.
      setChain(null);
      availability.refetch();
      setError(bundleApiError(err, "No pudimos reservar el combo. Intenta de nuevo."));
    }
  }

  const chains = availability.data?.chains ?? [];
  const late = chain ? isWithinCancellationWindow(chain.start) : false;

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-right-4 duration-300">
      <BackLink to={isReschedule ? "/my/appointments" : "/"} label={isReschedule ? "Mis citas" : "Inicio"} />

      <header className="space-y-1">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[2px] text-brand-indigo-1">
          <Zap className="h-3.5 w-3.5" />
          {isReschedule ? "Cambiar horario del combo" : "Reserva fácil"}
        </p>
        <h1 className="text-2xl font-semibold">{bundle.name}</h1>
        <p className="text-sm text-muted-foreground">
          {bundle.public_description || bundleStepsLabel(bundle)}
        </p>
        <p className="flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin className="h-3 w-3" />
          {bundle.location_name}
        </p>
      </header>

      {!isReschedule && pets.length > 1 && (
        <section className="space-y-2">
          <h2 className="text-sm font-medium">¿Para quién?</h2>
          <div className="flex flex-wrap gap-2">
            {pets.map((p) => (
              <Button
                key={p.id}
                type="button"
                size="sm"
                variant={p.id === petId ? "default" : "outline"}
                aria-pressed={p.id === petId}
                onClick={() => {
                  setPickedPetId(p.id);
                  setChain(null);
                }}
              >
                <PawPrint />
                {p.name}
              </Button>
            ))}
          </div>
        </section>
      )}

      {pets.length === 0 && petsData && (
        <EmptyState
          title="Registra a tu Doggo primero"
          action={
            <Button asChild>
              <Link to="/pets/new">Agregar mascota</Link>
            </Button>
          }
        />
      )}

      {pet && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium">¿Cuándo?</h2>
          <WeekStrip
            value={date}
            onChange={(d) => {
              setDate(d);
              setChain(null);
            }}
          />
          {availability.isLoading ? (
            <LoadingState rows={3} />
          ) : availErr?.code === "pet_missing_data" ? (
            <EmptyState
              title={`Completa el perfil de ${pet.name}`}
              description="Necesitamos su peso y tipo de pelo para calcular cuánto dura el grooming."
              action={
                <Button asChild>
                  <Link to={`/pets/${pet.id}/edit`}>Completar perfil</Link>
                </Button>
              }
            />
          ) : availability.isError ? (
            <EmptyState
              title="No pudimos cargar la disponibilidad"
              description={availErr?.error}
            />
          ) : chains.length === 0 ? (
            <EmptyState
              illustration={<EmptyCalendarIllustration />}
              title="No hay horarios para el combo"
              description="Prueba otro día."
            />
          ) : (
            <ul className="grid grid-cols-2 gap-2" aria-label="Horarios del combo">
              {chains.map((c) => {
                const selected = chain?.start === c.start;
                return (
                  <li key={c.start}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setChain(c)}
                      className={cn(
                        "w-full rounded-2xl border-2 border-ink px-3 py-2 text-left text-sm transition-colors",
                        selected ? "bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
                      )}
                    >
                      <span className="block font-semibold">
                        {formatTime(c.start)} – {formatTime(c.end)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {chain && pet && (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Resumen</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-0 text-sm">
              <p className="font-medium capitalize">{formatLongDate(chain.start)}</p>
              {chain.steps.map((s, i) => {
                const step = bundle.steps[i];
                const price = prices[i];
                return (
                  <div key={s.start} className="flex items-start gap-3">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{step?.service_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatTime(s.start)} – {formatTime(s.end)}
                        {step && ` · ${step.business_unit_name}`}
                      </p>
                    </div>
                    {price !== null && price > 0 && (
                      <span className="shrink-0 font-medium">{money(price)}</span>
                    )}
                  </div>
                );
              })}
              <div className="flex items-center gap-3">
                <PawPrint className="h-4 w-4 shrink-0 text-muted-foreground" />
                <p className="flex-1 font-medium">{pet.name}</p>
              </div>
              {total !== null && total > 0 && (
                <div className="flex justify-between border-t pt-3 font-semibold">
                  <span>Total</span>
                  <span>{money(total)}</span>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Cada servicio se cobra al terminar. Si el groomer aplica algún
                extra, se agrega a ese servicio.
              </p>
            </CardContent>
          </Card>

          <div className="space-y-1.5">
            <Label htmlFor="bundle-notes">Notas</Label>
            <Textarea
              id="bundle-notes"
              placeholder="¿Algo que el equipo deba saber? (opcional)"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={500}
            />
          </div>

          {paymentEnabled && <PaymentSection ref={paymentRef} />}

          <p
            className={cn(
              "rounded-md border p-3 text-xs",
              late
                ? "border-destructive/20 bg-destructive/5 text-destructive"
                : "text-muted-foreground",
            )}
          >
            {late
              ? `Tu combo empieza en menos de ${CANCELLATION_WINDOW_HOURS} horas: si cancelas o no llegas, se aplica el cargo por cancelación tardía de cada servicio.`
              : `Puedes cambiar el horario o cancelar sin costo hasta ${CANCELLATION_WINDOW_HOURS} horas antes.`}
          </p>
        </>
      )}

      {!isReschedule && <OutstandingBalanceBanner context="booking" />}

      <FormErrors message={error ?? undefined} />

      {chain && pet && (
        <Button
          variant="brand"
          size="lg"
          className="w-full"
          onClick={handleConfirm}
          disabled={pending || blockedByDebt}
        >
          {pending
            ? "Agendando…"
            : isReschedule
              ? "Cambiar horario"
              : "Reservar combo"}
        </Button>
      )}
    </div>
  );
}
