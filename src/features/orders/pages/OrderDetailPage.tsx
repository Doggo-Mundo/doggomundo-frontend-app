import { useMemo } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import {
  CalendarDays,
  ChevronRight,
  Crown,
  MapPin,
  PawPrint,
  Receipt,
  RotateCcw,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LoadingState } from "@/components/shared/LoadingState";
import { EmptyState } from "@/components/shared/EmptyState";
import { BackLink } from "@/features/pets/components/BackLink";
import { OrderStatusBadge } from "@/features/orders/components/OrderStatusBadge";
import { PickupStatusBadge } from "@/features/orders/components/PickupStatusBadge";
import { formatMoney } from "@/features/orders/lib/format-money";
import { useOrder } from "@/api/hooks/use-orders";
import { usePets } from "@/api/hooks/use-pets";
import { formatDateTime } from "@/lib/format-date";
import { ORDER_LINE_TYPE_LABEL, type OrderLine } from "@/types/order";

interface TotalRowProps {
  label: string;
  amount: string;
  currency: string;
  emphasis?: boolean;
}

/** "Te reembolsamos 1 de 2 · $299.00" bajo la línea reembolsada. */
function RefundedLineNote({ line, currency }: { line: OrderLine; currency: string }) {
  const amount = Number(line.refunded_amount ?? 0);
  if (amount <= 0) return null;
  const units = Math.floor(Number(line.refunded_quantity ?? 0));
  const total = Number(line.quantity);
  const label =
    units >= total && total > 0
      ? "Te reembolsamos"
      : units > 0
        ? `Te reembolsamos ${units} de ${total}`
        : "Reembolso parcial";
  return (
    <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
      <RotateCcw className="h-3 w-3" aria-hidden />
      {label} · {formatMoney(line.refunded_amount!, currency)}
    </p>
  );
}

function TotalRow({ label, amount, currency, emphasis }: TotalRowProps) {
  return (
    <div
      className={
        "flex justify-between py-1 text-sm " +
        (emphasis ? "font-semibold text-foreground" : "text-muted-foreground")
      }
    >
      <span>{label}</span>
      <span>{formatMoney(amount, currency)}</span>
    </div>
  );
}

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: order, isLoading, isError } = useOrder(id ?? "");
  const { data: petsData } = usePets();

  const petName = useMemo(() => {
    if (!order?.pet) return null;
    return petsData?.results.find((p) => p.id === order.pet)?.name ?? null;
  }, [order, petsData]);

  if (!id) return <Navigate to="/my/orders" replace />;

  if (isLoading) {
    return (
      <div className="space-y-4">
        <BackLink to="/my/orders" label="Mis órdenes" />
        <LoadingState rows={3} />
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="space-y-4">
        <BackLink to="/my/orders" label="Mis órdenes" />
        <EmptyState title="No pudimos cargar esta orden" />
      </div>
    );
  }

  const coverage = order.membership_coverage;
  const isFullyCovered = coverage?.is_fully_covered;
  const isPartiallyCovered = coverage?.is_partially_covered;
  const membershipDiscount = Number(coverage?.covered_total_mxn ?? 0);

  // "Monto neto" = lo que va a cobrar (o ya cobró) al cliente.
  // Para orders pagadas usamos el Payment ledger (charged_total_mxn).
  // Para orders pendientes ese ledger es 0 (aún no hay cobro), así
  // que caemos al esperado: total - membership_coverage. Sin esto
  // el header pintaba "$0.00" en orders pendientes con coverage
  // parcial y el cliente no entendía cuánto le van a cobrar.
  const chargedFromLedger = Number(order.charged_total_mxn ?? 0);
  // Una orden reembolsada completa también se cobró: se lee del ledger.
  const wasCharged = order.status === "paid" || order.status === "refunded";
  const refundedTotal = Number(order.refunded_total_mxn ?? 0);
  const netAmount =
    wasCharged
      ? chargedFromLedger
      : Number(order.total) - membershipDiscount;
  // Sin cargo real = no queda saldo a cobrar. Incluye tanto el caso
  // 'membership cubrió todo' como 'orden vaciada por completo'.
  const displaysAsNoCharge = isFullyCovered || netAmount <= 0;

  // F-D: label del monto pagado refleja el método real, no siempre
  // "Cargado a tu tarjeta". Cuando el admin cerró la orden en
  // sucursal con efectivo o TPV, el customer debe verlo así en su
  // historial. Fallback a "Cargado a tu tarjeta" cuando no hay
  // Payment aún (edge, orden paid sin ledger — no debería pasar en
  // prod pero por defensiva no rompemos la UI).
  const paidLabel = (() => {
    switch (order.effective_payment_method) {
      case "cash": return "Pagaste en efectivo";
      case "external_terminal":
        return "Pagaste en terminal (TPV)";
      case "transfer": return "Pagaste por transferencia";
      case "card":
      case "online":
      default: return "Cargado a tu tarjeta";
    }
  })();

  return (
    <div className="space-y-4">
      <BackLink to="/my/orders" label="Mis órdenes" />

      <header className="space-y-2">
        <OrderStatusBadge status={order.status} />
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <Receipt className="h-6 w-6 text-muted-foreground" />
          {displaysAsNoCharge
            ? "Sin cargo"
            : formatMoney(netAmount.toFixed(2), order.currency)}
        </h1>
        {(isFullyCovered || isPartiallyCovered) && (
          <p className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
            <Crown className="h-3 w-3" />
            {isFullyCovered
              ? "Cubierto por tu membresía"
              : "Cubierto parcialmente por tu membresía"}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          {order.paid_at
            ? `Pagada el ${formatDateTime(order.paid_at)}`
            : `Creada el ${formatDateTime(order.created_at)}`}
        </p>
      </header>

      {order.pickup_status && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recoger en sucursal</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pt-0 text-sm">
            <PickupStatusBadge
              status={order.pickup_status}
              label={order.pickup_status_display}
            />
            {order.location_name && (
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-muted-foreground" />
                {order.location_name}
              </p>
            )}
            {order.pickup_status === "pending" && (
              <p className="text-xs text-muted-foreground">
                Te avisamos por correo cuando esté listo para recoger.
              </p>
            )}
            {order.pickup_status === "ready" && (
              <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">
                {order.location_name
                  ? `Pasa a recogerlo a ${order.location_name}.`
                  : "Pasa a recogerlo a la sucursal."}
                {order.ready_at && (
                  <span className="block text-xs font-normal">
                    Listo desde el {formatDateTime(order.ready_at)}
                  </span>
                )}
              </p>
            )}
            {order.pickup_status === "picked_up" && order.picked_up_at && (
              <p className="text-xs text-muted-foreground">
                Entregado el {formatDateTime(order.picked_up_at)}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Detalle</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-0">
          {order.lines.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin conceptos.</p>
          ) : (
            <ul className="space-y-2">
              {order.lines.map((line) => (
                <li
                  key={line.id}
                  className="flex items-start justify-between gap-3 border-b pb-2 last:border-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {line.description_snapshot}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {ORDER_LINE_TYPE_LABEL[line.line_type]}
                      {Number(line.quantity) > 1 && ` · ${line.quantity}×`}
                      {" · "}
                      {formatMoney(line.unit_price, order.currency)}
                    </p>
                    {line.covered_by_membership && (
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                        <Crown className="h-3 w-3" />
                        Cubierto por tu membresía
                      </p>
                    )}
                    <RefundedLineNote line={line} currency={order.currency} />
                  </div>
                  <span
                    className={
                      "shrink-0 text-sm font-medium"
                      + (line.covered_by_membership
                        ? " text-muted-foreground line-through"
                        : "")
                    }
                  >
                    {formatMoney(line.line_total, order.currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Totales</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {/* Los precios ya incluyen IVA: no se muestra "subtotal +
              impuestos" (parecía que el IVA se sumaba encima); el IVA
              se informa como nota debajo del total. */}
          {Number(order.discounts_total) > 0 && (
            <TotalRow
              label="Descuentos"
              amount={`-${order.discounts_total}`}
              currency={order.currency}
            />
          )}
          {membershipDiscount > 0 && (
            <TotalRow
              label="Cubierto por membresía"
              amount={`-${coverage!.covered_total_mxn}`}
              currency={order.currency}
            />
          )}
          <div className="mt-1 border-t pt-1">
            <TotalRow
              label={
                displaysAsNoCharge
                  ? "Total a pagar"
                  : wasCharged
                    ? paidLabel
                    : "Total a pagar"
              }
              amount={netAmount.toFixed(2)}
              currency={order.currency}
              emphasis
            />
            {Number(order.tax_total) > 0 && (
              <p className="text-right text-xs text-muted-foreground">
                Incluye IVA de {formatMoney(order.tax_total, order.currency)}
              </p>
            )}
          </div>
          {refundedTotal > 0 && (
            <div className="mt-1 border-t pt-1">
              <TotalRow
                label="Te reembolsamos"
                amount={`-${refundedTotal.toFixed(2)}`}
                currency={order.currency}
              />
              <TotalRow
                label="Pagado neto"
                amount={Math.max(netAmount - refundedTotal, 0).toFixed(2)}
                currency={order.currency}
                emphasis
              />
              <p className="text-right text-xs text-muted-foreground">
                El reembolso puede tardar unos días en verse en tu estado de cuenta.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {(order.appointment || petName) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Asociado a</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 pt-0">
            {order.appointment && (
              <Link
                to={`/my/appointments/${order.appointment}`}
                className="flex items-center gap-3 rounded-md px-2 py-2.5 text-sm transition-colors hover:bg-muted"
              >
                <CalendarDays className="h-4 w-4 text-muted-foreground" />
                <span className="flex-1">Ver la cita relacionada</span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            )}
            {petName && order.pet && (
              <Link
                to={`/pets/${order.pet}`}
                className="flex items-center gap-3 rounded-md px-2 py-2.5 text-sm transition-colors hover:bg-muted"
              >
                <PawPrint className="h-4 w-4 text-muted-foreground" />
                <span className="flex-1">{petName}</span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            )}
          </CardContent>
        </Card>
      )}

      {order.notes && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Notas</CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-sm whitespace-pre-line">
            {order.notes}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
