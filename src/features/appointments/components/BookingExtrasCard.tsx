import { Link } from "react-router-dom";
import { ChevronRight, Package, PackageCheck, RotateCcw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/features/orders/lib/format-money";
import type { BookingExtras } from "@/types/appointment";

/**
 * "Extras de tu reserva": productos que el cliente agregó al reservar. Se
 * cobran junto con la cita y se entregan en sucursal; si se reembolsó
 * alguno, la línea lo dice.
 */
export function BookingExtrasCard({ extras }: { extras: BookingExtras | null | undefined }) {
  if (!extras || extras.lines.length === 0) return null;
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2 text-base">
          {extras.delivered ? (
            <PackageCheck className="h-4 w-4 text-primary" aria-hidden />
          ) : (
            <Package className="h-4 w-4 text-muted-foreground" aria-hidden />
          )}
          Extras de tu reserva
        </CardTitle>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
          {extras.delivered ? "Entregado" : "Te los entregamos en sucursal"}
        </span>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        <ul className="space-y-2">
          {extras.lines.map((line, i) => (
            <li
              key={i}
              className="flex items-start justify-between gap-3 border-b pb-2 text-sm last:border-0 last:pb-0"
            >
              <div className="min-w-0">
                <p className="font-medium">
                  {line.quantity} × {line.description}
                </p>
                {line.refunded_quantity > 0 && (
                  <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                    <RotateCcw className="h-3 w-3" aria-hidden />
                    {line.refunded_quantity >= line.quantity
                      ? "Te lo reembolsamos"
                      : `Te reembolsamos ${line.refunded_quantity} de ${line.quantity}`}
                  </p>
                )}
              </div>
              <span className="shrink-0 font-medium">{formatMoney(line.line_total)}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">Se cobran junto con tu cita.</p>
        <Link
          to={`/my/orders/${extras.order}`}
          className="flex items-center justify-between rounded-md border px-3 py-2 text-sm hover:bg-muted"
        >
          Ver el detalle del cobro
          <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
        </Link>
      </CardContent>
    </Card>
  );
}
