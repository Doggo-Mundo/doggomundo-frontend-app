import { Link } from "react-router-dom";
import { ChevronRight, Clock, Zap } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useBundles } from "@/api/hooks/use-bundles";
import {
  bundlePriceLabel,
  bundleStepsLabel,
} from "@/features/bundles/lib/bundle-text";

/** Sección "Reserva fácil" del home: combos de servicios que se reservan
 *  de una vez en horarios pegados. No aparece si no hay combos publicados. */
export function BundleShowcase() {
  const { data: bundles } = useBundles();
  if (!bundles || bundles.length === 0) return null;
  // Con más de una sucursal se dice dónde es cada combo.
  const manyLocations = new Set(bundles.map((b) => b.location)).size > 1;

  return (
    <section className="space-y-2" aria-labelledby="reserva-facil">
      <h2
        id="reserva-facil"
        className="font-sans text-xs font-bold uppercase tracking-[2px] text-brand-indigo-1"
      >
        Reserva fácil
      </h2>
      <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
        {bundles.map((bundle) => {
          const price = bundlePriceLabel(bundle);
          return (
            <Link
              key={bundle.id}
              to={`/book/bundle/${bundle.id}`}
              className="block w-64 shrink-0 snap-start rounded-3xl outline-none transition-transform active:scale-[0.98] focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Card size="sm" className="h-full transition-shadow hover:shadow-md">
                {bundle.image && (
                  <img src={bundle.image} alt="" className="h-28 w-full object-cover" />
                )}
                <div className="flex items-start gap-2 px-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="flex items-center gap-1.5 font-medium">
                      <Zap className="h-4 w-4 shrink-0 text-primary" />
                      <span className="truncate">{bundle.name}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {bundle.public_description || bundleStepsLabel(bundle)}
                    </p>
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {bundle.duration_minutes} min
                      {price && ` · ${price}`}
                    </p>
                    {manyLocations && (
                      <p className="text-xs text-muted-foreground">
                        {bundle.location_name}
                      </p>
                    )}
                  </div>
                  <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground" />
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
