import { Link } from "react-router-dom";
import { AlertTriangle, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  hasOutstandingBalance,
  useOutstandingBalance,
} from "@/api/hooks/use-payments";
import { formatMoney } from "@/features/orders/lib/format-money";

/**
 * Acceso a "Pagos pendientes" en el perfil. Solo aparece mientras hay un
 * adeudo: para la mayoría de los clientes sería ruido, y quien sí debe
 * algo lo encuentra también si entra por el perfil en vez del inicio.
 */
export function OutstandingProfileLink() {
  const { data } = useOutstandingBalance();
  if (!hasOutstandingBalance(data)) return null;

  return (
    <Button
      asChild
      variant="outline"
      className="w-full justify-between border-destructive/40 text-destructive hover:text-destructive"
    >
      <Link to="/outstanding">
        <span className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4" />
          Pagos pendientes
        </span>
        <span className="flex items-center gap-1 tabular-nums">
          {formatMoney(data!.total)}
          <ChevronRight className="h-4 w-4" />
        </span>
      </Link>
    </Button>
  );
}
