import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { CalendarClock, ChevronRight, X, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useCancelBundle } from "@/api/hooks/use-bundles";
import { bundleApiError } from "@/features/bundles/lib/bundle-text";
import {
  CANCELLATION_WINDOW_HOURS,
  formatTime,
  isWithinCancellationWindow,
} from "@/lib/format-date";
import { cn } from "@/lib/utils";
import type { AppointmentGroupInfo } from "@/types/appointment";

interface Props {
  /** Id de la cita que se está viendo (se resalta en la lista). */
  appointmentId: string;
  petId: string | null;
  group: AppointmentGroupInfo;
}

/**
 * Combo al que pertenece la cita: sus pasos en orden, y las acciones sobre
 * el combo completo. Reagendar solo se hace sobre todo el combo (un paso
 * suelto rompería la secuencia); cancelar un solo paso sigue disponible
 * desde el botón de la cita.
 */
export function BundleGroupCard({ appointmentId, petId, group }: Props) {
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const cancel = useCancelBundle(group.id);

  const steps = group.steps ?? [];
  const pending = steps.filter((s) => s.status === "scheduled");
  const lateSteps = pending.filter((s) => isWithinCancellationWindow(s.scheduled_start));
  const canReschedule =
    pending.length > 0 && lateSteps.length === 0 && Boolean(group.bundle);

  async function handleCancel() {
    try {
      await cancel.mutateAsync({ acknowledgePenalty: lateSteps.length > 0 });
      toast.success(
        lateSteps.length > 0
          ? "Tu combo fue cancelado. Se aplicará el cargo por cancelación tardía."
          : "Tu combo fue cancelado.",
      );
      setConfirmOpen(false);
      navigate("/my/appointments", { replace: true });
    } catch (err) {
      toast.error(bundleApiError(err, "No pudimos cancelar el combo. Intenta de nuevo."));
    }
  }

  const rescheduleTo =
    `/book/bundle/${group.bundle}?reschedule=${group.id}` + (petId ? `&pet=${petId}` : "");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5 text-base">
          <Zap className="h-4 w-4 text-primary" />
          {group.name}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 pt-0 text-sm">
        <ol className="space-y-1" aria-label="Servicios del combo">
          {steps.map((step) => {
            const current = step.id === appointmentId;
            return (
              <li key={step.id}>
                <Link
                  to={`/my/appointments/${step.id}`}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2 rounded-xl px-2 py-1.5 transition-colors hover:bg-muted",
                    current && "bg-muted",
                  )}
                >
                  <span className="w-24 shrink-0 font-medium">
                    {formatTime(step.scheduled_start)} – {formatTime(step.scheduled_end)}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{step.service_name}</span>
                  {step.status !== "scheduled" && (
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {step.status_display}
                    </span>
                  )}
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ol>

        {pending.length > 0 && (
          <div className="space-y-2">
            {canReschedule && (
              <Button asChild variant="outline" className="w-full">
                <Link to={rescheduleTo}>
                  <CalendarClock />
                  Cambiar horario del combo
                </Link>
              </Button>
            )}
            {lateSteps.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Faltan menos de {CANCELLATION_WINDOW_HOURS} horas: ya no se
                puede cambiar el horario del combo.
              </p>
            )}
            <Button
              variant="outline"
              className="w-full text-destructive"
              onClick={() => setConfirmOpen(true)}
            >
              <X />
              Cancelar combo
            </Button>
          </div>
        )}
      </CardContent>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={lateSteps.length > 0 ? "Cancelación tardía con cargo" : "Cancelar combo"}
        description={
          lateSteps.length > 0
            ? `${lateSteps.length === 1 ? "Un servicio" : `${lateSteps.length} servicios`} del combo ${lateSteps.length === 1 ? "empieza" : "empiezan"} en menos de ${CANCELLATION_WINDOW_HOURS} horas: si cancelas ahora se aplica el cargo por cancelación tardía de ${lateSteps.length === 1 ? "ese servicio" : "cada uno"}. Esta acción no se puede deshacer.`
            : `Se cancelan ${pending.length === 1 ? "el servicio pendiente" : `los ${pending.length} servicios pendientes`} del combo. Esta acción no se puede deshacer.`
        }
        confirmLabel={lateSteps.length > 0 ? "Acepto el cargo y cancelo" : "Cancelar combo"}
        cancelLabel="Volver"
        variant="destructive"
        onConfirm={handleCancel}
        isLoading={cancel.isPending}
      />
    </Card>
  );
}
