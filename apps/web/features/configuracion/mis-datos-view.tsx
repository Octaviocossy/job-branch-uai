"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useActualizarMisDatos } from "@/hooks/use-actualizar-mis-datos";
import { useMisDatos } from "@/hooks/use-mis-datos";
import { usePermissions } from "@/hooks/use-permissions";
import { type ActualizarMisDatosInput, actualizarMisDatosSchema, EResult, type MisDatos } from "@/models";

export function MisDatosView() {
  const { data: result } = useMisDatos();

  if (!result) {
    return <div className="p-6 text-sm text-muted-foreground">Cargando tus datos…</div>;
  }

  if (result.type === EResult.ERROR) {
    return <div className="p-6 text-sm text-destructive">{result.value.getUserMessage()}</div>;
  }

  return <MisDatosForm datos={result.value} />;
}

/** The name and the email are the account's; only the LinkedIn is edited here. */
function MisDatosForm({ datos }: { datos: MisDatos }) {
  const actualizar = useActualizarMisDatos();
  const { canDo } = usePermissions();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ActualizarMisDatosInput>({ resolver: zodResolver(actualizarMisDatosSchema), defaultValues: { linkedin: datos.linkedin ?? null } });
  const puedeEditar = canDo("editMisDatos");

  return (
    <div className="mx-auto max-w-2xl space-y-5 p-4 sm:p-6">
      <div>
        <p className="text-xs text-muted-foreground">Configuración / Mis datos</p>
        <h1 className="mt-1 text-xl font-semibold text-foreground">Mis datos</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">Lo que ve el postulante de las postulaciones que tenés a cargo</p>
      </div>

      <form onSubmit={handleSubmit((input) => actualizar.mutate(input))} className="space-y-4 rounded-lg border border-border bg-card p-5" noValidate>
        <div className="space-y-2">
          <Label htmlFor="mis-datos-nombre">Nombre</Label>
          <Input id="mis-datos-nombre" value={datos.nombre} readOnly disabled />
        </div>
        <div className="space-y-2">
          <Label htmlFor="mis-datos-email">Email</Label>
          <Input id="mis-datos-email" type="email" value={datos.email} readOnly disabled />
        </div>
        <div className="space-y-2">
          <Label htmlFor="mis-datos-linkedin">LinkedIn</Label>
          <Input
            id="mis-datos-linkedin"
            type="url"
            placeholder="https://www.linkedin.com/in/tu-perfil"
            readOnly={!puedeEditar}
            aria-invalid={Boolean(errors.linkedin)}
            // An empty field clears the LinkedIn.
            {...register("linkedin", { setValueAs: (valor: string | null) => valor?.trim() || null })}
          />
          {errors.linkedin && <p className="text-destructive text-xs">{errors.linkedin.message}</p>}
        </div>

        {actualizar.data?.type === EResult.ERROR && (
          <p role="alert" className="text-destructive text-sm">
            {actualizar.data.value.getUserMessage()}
          </p>
        )}
        {actualizar.data?.type === EResult.SUCCESS && (
          <p role="status" className="text-emerald-500 text-sm">
            Guardaste tus datos
          </p>
        )}

        {puedeEditar && (
          <Button type="submit" disabled={actualizar.isPending}>
            {actualizar.isPending ? "Guardando…" : "Guardar"}
          </Button>
        )}
      </form>
    </div>
  );
}
