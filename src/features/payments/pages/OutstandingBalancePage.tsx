import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { CheckCircle2, CreditCard, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoadingState } from "@/components/shared/LoadingState";
import { FormErrors } from "@/components/shared/FormErrors";
import { AddCardForm } from "@/features/payments/components/AddCardForm";
import { stripeEnabled } from "@/features/payments/stripe-enabled";
import { extractPayError } from "@/features/payments/lib/pay-errors";
import { formatMoney } from "@/features/orders/lib/format-money";
import { formatLongDate } from "@/lib/format-date";
import {
  hasOutstandingBalance,
  useOutstandingBalance,
  usePayOutstanding,
  usePaymentMethods,
  type OutstandingAppointment,
  type PaymentMethod,
} from "@/api/hooks/use-payments";

/**
 * Liquidar adeudos: citas cuyo cobro con tarjeta falló. El cliente elige
 * (o agrega) una tarjeta y se cobran una por una; en cuanto Stripe
 * confirma, el backend las marca pagadas y vuelve a aceptar reservas.
 */
export function OutstandingBalancePage() {
  const balance = useOutstandingBalance();
  const cards = usePaymentMethods();
  const pay = usePayOutstanding();
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  if (balance.isLoading || cards.isLoading) {
    return (
      <PageShell>
        <LoadingState rows={2} />
      </PageShell>
    );
  }

  if (!hasOutstandingBalance(balance.data)) {
    return (
      <PageShell>
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-8 text-center">
            <CheckCircle2 className="h-10 w-10 text-emerald-600" aria-hidden />
            <p className="font-semibold">No tienes pagos pendientes</p>
            <Button asChild variant="brand">
              <Link to="/book">Hacer una reserva</Link>
            </Button>
          </CardContent>
        </Card>
      </PageShell>
    );
  }

  const debts = balance.data!.appointments;
  const savedCards = cards.data ?? [];
  const cardId =
    selected ??
    savedCards.find((c) => c.is_default)?.id ??
    savedCards[0]?.id ??
    null;

  async function handlePay() {
    if (!cardId) return;
    setError(null);
    setPaying(true);
    let pending = false;
    try {
      // En serie: si una tarjeta se rechaza no tiene caso intentar las
      // demás con la misma tarjeta. Un combo se paga una sola vez: el
      // cobro de uno de sus pasos cubre todos.
      for (const debt of oneChargeEach(debts)) {
        const result = await pay.mutateAsync({
          appointmentId: debt.id,
          paymentMethodId: cardId,
        });
        pending = pending || result.pending;
      }
      if (pending) {
        toast.info("Tu pago está en proceso. Te avisaremos en unos minutos.");
      } else {
        toast.success("¡Listo! Ya puedes hacer nuevas reservas.");
      }
    } catch (err) {
      setError(extractPayError(err));
    } finally {
      setPaying(false);
    }
  }

  return (
    <PageShell>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Detalle</CardTitle>
          <CardDescription>
            No pudimos cobrar estas citas con la tarjeta registrada.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {debts.map((debt) => (
            <div
              key={debt.id}
              className="flex items-start justify-between gap-3 rounded-lg border p-3"
            >
              <div className="min-w-0 space-y-0.5">
                {debt.appointment_group_name && (
                  <p className="text-xs font-medium text-primary">
                    Combo {debt.appointment_group_name}
                  </p>
                )}
                <p className="font-medium">{debt.services.join(", ")}</p>
                <p className="text-xs text-muted-foreground">
                  {debt.business_unit_name} · {debt.location_name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatLongDate(debt.scheduled_start)} · {debt.status_display}
                </p>
              </div>
              <span className="shrink-0 font-semibold tabular-nums">
                {formatMoney(debt.amount)}
              </span>
            </div>
          ))}
          <div className="flex items-center justify-between border-t pt-3">
            <span className="font-semibold">Total</span>
            <span className="text-lg font-bold tabular-nums">
              {formatMoney(balance.data!.total)}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
          <div className="space-y-1">
            <CardTitle className="text-base">Tarjeta</CardTitle>
            <CardDescription>
              {savedCards.length === 0
                ? "Agrega una tarjeta para pagar."
                : "Elige con qué tarjeta pagar."}
            </CardDescription>
          </div>
          {!adding && stripeEnabled() && (
            <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
              <Plus className="mr-1 h-4 w-4" /> Agregar
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-2">
          {savedCards.map((pm) => (
            <CardOption
              key={pm.id}
              pm={pm}
              checked={pm.id === cardId}
              onSelect={() => setSelected(pm.id)}
            />
          ))}
          {adding && (
            <div className="rounded-lg border p-3">
              <AddCardForm
                onAdded={(pmId) => {
                  // La tarjeta recién agregada queda seleccionada para pagar.
                  setSelected(pmId);
                  setAdding(false);
                }}
                onCancel={() => setAdding(false)}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <FormErrors message={error ?? undefined} />

      <Button
        variant="brand"
        size="lg"
        className="w-full"
        onClick={handlePay}
        disabled={!cardId || paying}
      >
        {paying ? "Procesando…" : `Pagar ${formatMoney(balance.data!.total)}`}
      </Button>
    </PageShell>
  );
}

function CardOption({
  pm,
  checked,
  onSelect,
}: {
  pm: PaymentMethod;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 ${
        checked ? "border-primary bg-primary/5" : ""
      }`}
    >
      <input
        type="radio"
        name="outstanding-card"
        checked={checked}
        onChange={onSelect}
        className="h-4 w-4 accent-primary"
      />
      <CreditCard className="h-5 w-5 text-muted-foreground" aria-hidden />
      <span className="font-medium capitalize">
        {pm.brand} •••• {pm.last4}
      </span>
      <span className="ml-auto text-xs text-muted-foreground">
        {String(pm.exp_month).padStart(2, "0")}/{String(pm.exp_year).slice(-2)}
      </span>
    </label>
  );
}

function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="container mx-auto max-w-2xl space-y-6 p-4 md:p-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Pagos pendientes</h1>
        <p className="text-sm text-muted-foreground">
          Liquida tus pagos pendientes para seguir reservando.
        </p>
      </header>
      {children}
    </div>
  );
}

/** Un cobro por combo: de los pasos de un mismo combo solo se paga el
 *  primero (el backend cobra el combo completo); las citas sueltas van
 *  una por una. */
function oneChargeEach(debts: OutstandingAppointment[]): OutstandingAppointment[] {
  const seen = new Set<string>();
  return debts.filter((debt) => {
    const group = debt.appointment_group_id;
    if (!group) return true;
    if (seen.has(group)) return false;
    seen.add(group);
    return true;
  });
}
