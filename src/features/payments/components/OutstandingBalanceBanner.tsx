import { Link } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  hasOutstandingBalance,
  useOutstandingBalance,
} from "@/api/hooks/use-payments";
import { formatMoney } from "@/features/orders/lib/format-money";

interface Props {
  /** Texto extra según dónde se muestra (ej. en el flujo de reserva). */
  context?: "home" | "booking";
}

/**
 * Aviso de adeudo: una cita cuyo cobro con tarjeta falló. Mientras exista
 * el backend no acepta reservas nuevas, así que se avisa antes de que el
 * cliente recorra todo el wizard. No renderiza nada sin adeudo.
 */
export function OutstandingBalanceBanner({ context = "home" }: Props) {
  const { data } = useOutstandingBalance();
  if (!hasOutstandingBalance(data)) return null;

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center"
    >
      <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" aria-hidden />
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="font-semibold text-primary">
          Tienes un pago pendiente de {formatMoney(data!.total)}
        </p>
        <p className="text-sm text-muted-foreground">
          {context === "booking"
            ? "Para hacer nuevas reservas primero liquida el pago pendiente."
            : "No pudimos cobrar una cita anterior. Liquídalo para seguir reservando."}
        </p>
      </div>
      <Button asChild variant="brand" size="sm" className="shrink-0">
        <Link to="/outstanding">Pagar ahora</Link>
      </Button>
    </div>
  );
}
