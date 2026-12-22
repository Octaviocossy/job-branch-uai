"use client";

import { Info, Lock } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { NOTIFICACION_TIPO_CONFIG } from "@/config/notificacion.config";
import { useGuardarPreferencias } from "@/hooks/use-guardar-preferencias";
import { usePermissions } from "@/hooks/use-permissions";
import { usePreferencias } from "@/hooks/use-preferencias";
import { useRestablecerPreferencias } from "@/hooks/use-restablecer-preferencias";
import { EResult, type NotificacionTipo, type PreferenciaNotificacion, type TResult } from "@/models";

export function PreferenciasView() {
  const { data: result } = usePreferencias();

  if (!result) {
    return <div className="p-6 text-sm text-muted-foreground">Cargando preferencias…</div>;
  }

  if (result.type === EResult.ERROR) {
    return <div className="p-6 text-sm text-destructive">{result.value.getUserMessage()}</div>;
  }

  return <Preferencias guardadas={result.value} />;
}

function Preferencias({ guardadas }: { guardadas: PreferenciaNotificacion[] }) {
  const guardar = useGuardarPreferencias();
  const restablecer = useRestablecerPreferencias();
  const { canDo } = usePermissions();
  const [preferencias, setPreferencias] = useState(guardadas);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const pending = guardar.isPending || restablecer.isPending;

  const cambiar = (tipo: NotificacionTipo, cambio: Partial<Pick<PreferenciaNotificacion, "habilitada" | "recibirEmail">>) => {
    setAviso(null);
    setPreferencias((actuales) => actuales.map((preferencia) => (preferencia.tipo === tipo ? { ...preferencia, ...cambio } : preferencia)));
  };

  const terminar = (result: TResult<PreferenciaNotificacion[]>, texto: string) => {
    if (result.type === EResult.ERROR) {
      setAviso({ tipo: "error", texto: result.value.getUserMessage() });
      return;
    }

    setPreferencias(result.value);
    setAviso({ tipo: "ok", texto });
  };

  const handleGuardar = async () =>
    terminar(await guardar.mutateAsync(preferencias.map(({ tipo, habilitada, recibirEmail }) => ({ tipo, habilitada, recibirEmail }))), "Preferencias guardadas");

  const handleRestablecer = async () => terminar(await restablecer.mutateAsync(), "Restableciste los valores por defecto");

  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
      <div>
        <p className="text-xs text-muted-foreground">Configuración / Notificaciones</p>
        <h1 className="mt-1 text-xl font-semibold text-foreground">Preferencias de notificación</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">Elegí qué avisos recibís y si también querés recibirlos por email</p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full min-w-md text-sm">
          <thead className="border-b border-border text-[11px] uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 text-left font-medium">Tipo de notificación</th>
              <th className="px-4 py-3 font-medium">Recibir</th>
              <th className="px-4 py-3 font-medium">En la app</th>
              <th className="px-4 py-3 font-medium">Email</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {preferencias.map(({ tipo, habilitada, recibirEmail, obligatoria }) => {
              const { label, descripcion } = NOTIFICACION_TIPO_CONFIG[tipo];

              return (
                <tr key={tipo}>
                  <td className="px-4 py-3">
                    <p className="flex items-center gap-2 font-medium text-foreground">
                      {label}
                      {obligatoria && (
                        <span className="flex items-center gap-1 rounded bg-amber-400/10 px-1.5 py-0.5 text-[10px] text-amber-500">
                          <Lock className="h-3 w-3" />
                          Obligatorio para tu rol
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">{descripcion}</p>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <input
                      type="checkbox"
                      aria-label={`Recibir: ${label}`}
                      checked={habilitada}
                      disabled={obligatoria}
                      onChange={(event) => cambiar(tipo, { habilitada: event.target.checked })}
                    />
                  </td>
                  <td className="px-4 py-3 text-center text-xs text-muted-foreground">{habilitada ? "Siempre" : "—"}</td>
                  <td className="px-4 py-3 text-center">
                    <input
                      type="checkbox"
                      aria-label={`Email: ${label}`}
                      checked={habilitada && recibirEmail}
                      disabled={!habilitada}
                      onChange={(event) => cambiar(tipo, { recibirEmail: event.target.checked })}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="flex items-center gap-2 rounded-md border border-primary/30 bg-primary/5 px-4 py-3 text-xs text-muted-foreground">
        <Info className="h-4 w-4 shrink-0 text-primary" />
        Los avisos que recibís siempre aparecen en la app. Los cambios se aplican a las notificaciones futuras.
      </p>

      {aviso && (
        <p role={aviso.tipo === "ok" ? "status" : "alert"} className={aviso.tipo === "ok" ? "text-sm text-emerald-500" : "text-destructive text-sm"}>
          {aviso.texto}
        </p>
      )}

      <div className="flex flex-wrap justify-between gap-3">
        {canDo("resetPreferencias") && (
          <Button variant="ghost" disabled={pending} onClick={handleRestablecer}>
            Restablecer valores por defecto
          </Button>
        )}
        {canDo("updatePreferencias") && (
          <Button className="ml-auto" disabled={pending} onClick={handleGuardar}>
            Guardar cambios
          </Button>
        )}
      </div>
    </div>
  );
}
