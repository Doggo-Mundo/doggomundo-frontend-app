import type { AppointmentItem } from "@/types/appointment";

/**
 * Textos de cancelación tardía según cómo se cubre la cita.
 *
 * Regla de negocio: si el servicio va con un crédito de la membresía, el
 * crédito se descuenta igual aunque el cliente cancele tarde o no llegue
 * (la membresía ya está pagada). Solo lo que no cubre un crédito se cobra
 * a la tarjeta.
 */
export interface LateCancelCopy {
  banner: string;
  title: string;
  description: string;
  confirmLabel: string;
  toast: string;
}

function money(n: number): string {
  return `$${n.toLocaleString("es-MX")}`;
}

export function lateCancelCopy(
  items: Pick<AppointmentItem, "price_snapshot" | "use_entitlement">[],
  windowHours: number,
): LateCancelCopy {
  const covered = items.some((it) => it.use_entitlement);
  const charged = items
    .filter((it) => !it.use_entitlement)
    .reduce((acc, it) => {
      const n = Number(it.price_snapshot ?? 0);
      return Number.isFinite(n) ? acc + n : acc;
    }, 0);
  const lead = `Faltan menos de ${windowHours} horas para tu cita.`;

  if (covered && charged <= 0) {
    return {
      banner: `${lead} Cancelar ahora descuenta el crédito de tu membresía de esta cita; no se cobra a tu tarjeta.`,
      title: "Cancelación tardía",
      description: `${lead} Si cancelas ahora se descuenta el crédito de tu membresía de esta cita. Esta acción no se puede deshacer.`,
      confirmLabel: "Acepto y cancelo",
      toast: "Tu cita fue cancelada. Se descontó el crédito de tu membresía.",
    };
  }
  if (covered) {
    return {
      banner: `${lead} Cancelar ahora descuenta el crédito de tu membresía y genera un cargo de ${money(charged)} por el resto de los servicios.`,
      title: "Cancelación tardía con cargo",
      description: `${lead} Si cancelas ahora se descuenta el crédito de tu membresía y se aplica un cargo de ${money(charged)} por el resto de los servicios. Esta acción no se puede deshacer.`,
      confirmLabel: "Acepto el cargo y cancelo",
      toast:
        "Tu cita fue cancelada. Se descontó el crédito de tu membresía y se aplicará el cargo por el resto.",
    };
  }
  const amount = charged > 0 ? ` de ${money(charged)}` : "";
  return {
    banner: `${lead} Cancelar ahora genera un cargo${amount} por cancelación tardía.`,
    title: "Cancelación tardía con cargo",
    description: `${lead} Si cancelas ahora se aplicará un cargo${amount} por cancelación tardía. Esta acción no se puede deshacer.`,
    confirmLabel: "Acepto el cargo y cancelo",
    toast: "Tu cita fue cancelada. Se aplicará el cargo por cancelación tardía.",
  };
}
