import { Scale } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePetWeights } from "@/api/hooks/use-pets";
import { formatDate } from "@/lib/format-date";

interface Props {
  petId: string;
  petName: string;
}

const W = 300;
const H = 96;
const PAD = 8;

function kg(value: string | number): string {
  const n = Number(value);
  return `${n.toLocaleString("es-MX", { maximumFractionDigits: 2 })} kg`;
}

/**
 * "Así ha cambiado el peso de {mascota}": las pesadas del estudio, del
 * veterinario y las que captura el dueño. Línea simple en SVG (sin librería
 * de gráficas) y las últimas pesadas. No aparece si no hay ninguna.
 */
export function PetWeightCard({ petId, petName }: Props) {
  const { data: records } = usePetWeights(petId);
  if (!records || records.length === 0) return null;

  // La API trae la más reciente primero; la gráfica va de izquierda a derecha.
  const ordered = [...records].reverse();
  const times = ordered.map((r) => new Date(r.measured_at).getTime());
  const weights = ordered.map((r) => Number(r.weight_kg));
  const [t0, t1] = [Math.min(...times), Math.max(...times)];
  const [w0, w1] = [Math.min(...weights), Math.max(...weights)];
  const x = (t: number) => (t1 === t0 ? W / 2 : PAD + ((t - t0) / (t1 - t0)) * (W - 2 * PAD));
  const y = (w: number) => (w1 === w0 ? H / 2 : H - PAD - ((w - w0) / (w1 - w0)) * (H - 2 * PAD));
  const points = ordered.map((_, i) => `${x(times[i])},${y(weights[i])}`).join(" ");
  const latest = records[0];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-1.5 text-base">
          <Scale className="h-4 w-4" />
          Así ha cambiado el peso de {petName}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 pt-0 text-sm">
        <p>
          <span className="text-2xl font-semibold">{kg(latest.weight_kg)}</span>{" "}
          <span className="text-xs text-muted-foreground">
            el {formatDate(latest.measured_at)}
          </span>
        </p>
        {ordered.length > 1 && (
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-24 w-full text-primary"
            role="img"
            aria-label={`Peso de ${petName}: de ${kg(weights[0])} a ${kg(weights[weights.length - 1])}`}
          >
            <polyline
              points={points}
              fill="none"
              stroke="currentColor"
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {ordered.map((r, i) => (
              <circle key={r.id} cx={x(times[i])} cy={y(weights[i])} r={3.5} fill="currentColor" />
            ))}
          </svg>
        )}
        <ul className="space-y-1" aria-label="Últimas pesadas">
          {records.slice(0, 5).map((r) => (
            <li key={r.id} className="flex justify-between gap-2 text-xs">
              <span className="text-muted-foreground">
                {formatDate(r.measured_at)} · {r.source_display}
              </span>
              <span className="font-medium">{kg(r.weight_kg)}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
