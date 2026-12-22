import type { ReactNode } from "react";
import { STATUS_CONFIG } from "@/config/status.config";
import type { Hito } from "@/models";
import { formatearFechaHora } from "@/utilities/date.utility";
import { cn } from "@/utilities/tailwind.utility";

/**
 * A branch's Hitos, oldest first: what happened and when, then who recorded it and when they did. `renderActions` puts
 * what the caller may do with one under it.
 */
export function HitoTimeline({ timeline, renderActions }: { timeline: Hito[]; renderActions?: (hito: Hito) => ReactNode }) {
  return (
    <div className="relative">
      <div className="absolute bottom-0 left-3 top-0 w-px bg-border" />

      <div className="space-y-5">
        {timeline.map((hito, index) => {
          const config = STATUS_CONFIG[hito.status];
          const isLast = index === timeline.length - 1;

          return (
            <div key={hito.id} className="relative flex gap-4 pl-8">
              <div
                className={cn(
                  "absolute left-0 flex h-6 w-6 items-center justify-center rounded-full border-2 border-background",
                  config.dot,
                  isLast && "ring-2 ring-current/20 ring-offset-2 ring-offset-card",
                )}
              >
                <span className="font-bold text-[8px] text-background">{index + 1}</span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="mb-0.5 flex flex-wrap items-center justify-between gap-2">
                  <span className={cn("font-semibold text-xs", config.color)}>{hito.tipo}</span>

                  <span className="font-mono text-[11px] text-muted-foreground">
                    {new Date(`${hito.date}T00:00:00`).toLocaleDateString("es-AR", { day: "numeric", month: "short" })}

                    {hito.daysInStage !== undefined && <span className="ml-2 text-muted-foreground/60">+{hito.daysInStage}d</span>}
                  </span>
                </div>

                {hito.observaciones && <p className="wrap-break-word text-muted-foreground text-xs">{hito.observaciones}</p>}

                <p className="mt-0.5 text-[11px] text-muted-foreground/60">
                  Registrado por {hito.emisor.nombre} · {formatearFechaHora(new Date(hito.registradoEn))}
                </p>

                {renderActions?.(hito)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
