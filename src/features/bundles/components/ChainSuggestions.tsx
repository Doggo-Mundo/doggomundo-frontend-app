import { toast } from "sonner";
import { Plus, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useChainAppointment, useChainOptions } from "@/api/hooks/use-bundles";
import { bundleApiError } from "@/features/bundles/lib/bundle-text";
import { formatTime } from "@/lib/format-date";
import type { AppointmentGroup, ChainOption } from "@/types/bundle";

interface Props {
  appointmentId: string;
  petName: string;
  /** Default: "¿Le agregas algo a {mascota}?". */
  title?: string;
  onAdded?: (group: AppointmentGroup) => void;
}

function priceLabel(price: string): string | null {
  const n = Number(price);
  return Number.isFinite(n) && n > 0 ? `$${n.toLocaleString("es-MX")}` : null;
}

/**
 * "¿Le agregas algo a {mascota}?": el siguiente servicio de algún combo de
 * la sucursal, justo al terminar la cita. Al agregarlo ambas citas quedan
 * ligadas en un combo. No se muestra si no hay nada que sugerir.
 */
export function ChainSuggestions({ appointmentId, petName, title, onAdded }: Props) {
  const { data: options } = useChainOptions(appointmentId);
  const chain = useChainAppointment(appointmentId);

  if (!options || options.length === 0) return null;

  async function handleAdd(option: ChainOption) {
    try {
      const group = await chain.mutateAsync({
        bundle: option.bundle,
        scheduled_start: option.start,
        slot_id: option.slot_id,
      });
      toast.success(
        `Agregamos ${option.service_name} a las ${formatTime(option.start)}.`,
      );
      onAdded?.(group);
    } catch (err) {
      toast.error(bundleApiError(err, "No pudimos agregar el servicio. Intenta de nuevo."));
    }
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5 text-base">
          <Zap className="h-4 w-4 text-primary" />
          {title ?? `¿Le agregas algo a ${petName}?`}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 pt-0 text-sm">
        {options.map((option) => {
          const price = priceLabel(option.price);
          return (
            <div key={option.service} className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{option.service_name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatTime(option.start)} – {formatTime(option.end)} ·{" "}
                  {option.business_unit_name}
                  {price && ` · ${price}`}
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => handleAdd(option)}
                disabled={chain.isPending}
                aria-label={`Agregar ${option.service_name} a las ${formatTime(option.start)}`}
              >
                <Plus />
                Agregar
              </Button>
            </div>
          );
        })}
        <p className="text-xs text-muted-foreground">
          Queda como combo con tu cita: justo al terminar, sin esperas.
        </p>
      </CardContent>
    </Card>
  );
}
