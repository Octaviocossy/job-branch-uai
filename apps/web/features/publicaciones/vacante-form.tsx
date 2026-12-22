"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { TecnologiaChip } from "@/components/tecnologia-chip";
import { TecnologiasInput } from "@/components/tecnologias-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useAlcanceVacante } from "@/hooks/use-alcance-vacante";
import { useGuardarVacante } from "@/hooks/use-guardar-vacante";
import {
  type ApiError,
  type CriteriosBusqueda,
  EResult,
  guardarVacanteSchema,
  type Modalidad,
  modalidadSchema,
  type Seniority,
  senioritySchema,
  type Tecnologia,
  tecnologiaSchema,
  type VacanteDetalle,
} from "@/models";
import { criteriosDe } from "@/utilities/criterios.utility";
import { diaLocal, formatearDia, sumarDias } from "@/utilities/date.utility";

interface VacanteFormValues {
  titulo: string;
  empresa: string;
  descripcion: string;
  tecnologias: Tecnologia[];
  modalidad: Modalidad | "";
  seniority: Seniority | "";
  fechaVencimiento: string;
}

const CAMPOS = ["titulo", "empresa", "descripcion", "tecnologias", "modalidad", "seniority", "fechaVencimiento"] as const satisfies readonly (keyof VacanteFormValues)[];

function esCampo(campo: unknown): campo is keyof VacanteFormValues {
  return CAMPOS.some((conocido) => conocido === campo);
}

function valoresDe(borrador: VacanteDetalle | undefined): VacanteFormValues {
  return {
    titulo: borrador?.titulo ?? "",
    empresa: borrador?.empresa ?? "",
    descripcion: borrador?.descripcion ?? "",
    tecnologias: borrador?.tecnologiasRequeridas.flatMap((tecnologia) => tecnologiaSchema.safeParse(tecnologia).data ?? []) ?? [],
    modalidad: borrador?.modalidad ?? "",
    seniority: borrador?.seniority ?? "",
    fechaVencimiento: borrador?.fechaVencimiento ?? "",
  };
}

interface VacanteFormProps {
  /** The draft to keep working on; omitted for a new vacancy. */
  borrador?: VacanteDetalle;
}

export function VacanteForm({ borrador }: VacanteFormProps) {
  const guardarVacante = useGuardarVacante();
  // A new draft gets its id the first time it is saved; from then on the form updates it.
  const [vacanteId, setVacanteId] = useState(borrador?.id);
  const [publicada, setPublicada] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    watch,
    getValues,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<VacanteFormValues>({ defaultValues: valoresDe(borrador) });

  // A field stops being marked as soon as it is corrected, not at the next attempt.
  useEffect(() => {
    const { unsubscribe } = watch((_valores, { name }) => {
      if (name) clearErrors(name);
    });

    return unsubscribe;
  }, [watch, clearErrors]);

  const mostrarError = (error: ApiError) => {
    const campos = Array.isArray(error.detalle.campos) ? error.detalle.campos.filter(esCampo) : [];

    for (const campo of campos) {
      setError(campo, { message: error.codigo === "FECHA_VENCIMIENTO_INVALIDA" ? error.getUserMessage() : "Completá este dato" });
    }

    setFormError(error.getUserMessage());
  };

  const guardar = async (publicar: boolean) => {
    clearErrors();
    setAviso(null);
    setFormError(null);

    const { modalidad, seniority, fechaVencimiento, ...resto } = getValues();
    // A draft and a publication ask for different things, so the schema depends on the button.
    const validado = guardarVacanteSchema.safeParse({
      ...resto,
      publicar,
      modalidad: modalidad || null,
      seniority: seniority || null,
      fechaVencimiento: fechaVencimiento || null,
    });

    if (!validado.success) {
      for (const { path, message } of validado.error.issues) {
        if (esCampo(path[0])) setError(path[0], { message });
      }

      setFormError("Revisá los campos marcados");
      return;
    }

    const result = await guardarVacante.mutateAsync({ id: vacanteId, input: validado.data });

    if (result.type === EResult.ERROR) {
      mostrarError(result.value);
      return;
    }

    setVacanteId(result.value.id);

    if (publicar) {
      setPublicada(true);
    } else {
      setAviso("Borrador guardado");
    }
  };

  const valores = watch();

  if (publicada && vacanteId) {
    return <VacantePublicada id={vacanteId} titulo={valores.titulo} />;
  }

  const errorDe = (campo: keyof VacanteFormValues) => ({
    "aria-invalid": errors[campo] !== undefined,
    "aria-describedby": errors[campo] ? `vacante-${campo}-error` : undefined,
  });

  return (
    <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6">
      <div>
        <p className="text-xs text-muted-foreground">
          <Link href="/publicaciones" className="text-primary hover:underline">
            Mis Publicaciones
          </Link>{" "}
          / {borrador ? "Editar borrador" : "Nueva vacante"}
        </p>
        <h1 className="mt-1 text-xl font-semibold text-foreground">{borrador ? "Editar borrador" : "Nueva vacante"}</h1>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <form
          noValidate
          className="space-y-4 rounded-lg border border-border bg-card p-5 lg:col-span-2"
          onSubmit={(event) => {
            event.preventDefault();
            guardar(true);
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="vacante-titulo">Título del puesto *</Label>
              <Input id="vacante-titulo" {...errorDe("titulo")} {...register("titulo")} />
              <CampoError campo="titulo" mensaje={errors.titulo?.message} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="vacante-empresa">Empresa *</Label>
              <Input id="vacante-empresa" {...errorDe("empresa")} {...register("empresa")} />
              <CampoError campo="empresa" mensaje={errors.empresa?.message} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="vacante-descripcion">Descripción *</Label>
            <Textarea id="vacante-descripcion" rows={5} {...errorDe("descripcion")} {...register("descripcion")} />
            <CampoError campo="descripcion" mensaje={errors.descripcion?.message} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="vacante-tecnologias">Tecnologías requeridas * (al menos una)</Label>
            <Controller
              control={control}
              name="tecnologias"
              render={({ field }) => (
                <TecnologiasInput
                  id="vacante-tecnologias"
                  value={field.value}
                  onChange={field.onChange}
                  invalid={errors.tecnologias !== undefined}
                  describedBy={errors.tecnologias ? "vacante-tecnologias-error" : undefined}
                />
              )}
            />
            <CampoError campo="tecnologias" mensaje={errors.tecnologias?.message} />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="vacante-modalidad">Modalidad *</Label>
              <NativeSelect id="vacante-modalidad" {...errorDe("modalidad")} {...register("modalidad")}>
                <option value="">Elegí una</option>
                {modalidadSchema.options.map((modalidad) => (
                  <option key={modalidad}>{modalidad}</option>
                ))}
              </NativeSelect>
              <CampoError campo="modalidad" mensaje={errors.modalidad?.message} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="vacante-seniority">Seniority *</Label>
              <NativeSelect id="vacante-seniority" {...errorDe("seniority")} {...register("seniority")}>
                <option value="">Elegí uno</option>
                {senioritySchema.options.map((seniority) => (
                  <option key={seniority}>{seniority}</option>
                ))}
              </NativeSelect>
              <CampoError campo="seniority" mensaje={errors.seniority?.message} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="vacante-fechaVencimiento">Fecha de vencimiento *</Label>
              <Input id="vacante-fechaVencimiento" type="date" min={diaLocal(sumarDias(new Date(), 1))} {...errorDe("fechaVencimiento")} {...register("fechaVencimiento")} />
              <CampoError campo="fechaVencimiento" mensaje={errors.fechaVencimiento?.message} />
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-destructive text-sm">
              {formError}
            </p>
          )}
          {aviso && (
            <p role="status" className="text-sm text-emerald-500">
              {aviso}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
            <p className="mr-auto max-w-56 text-xs text-muted-foreground">* Obligatorio para publicar. Un borrador puede guardarse incompleto.</p>
            <Button asChild variant="ghost">
              <Link href="/publicaciones">Cancelar</Link>
            </Button>
            <Button type="button" variant="outline" disabled={guardarVacante.isPending} onClick={() => guardar(false)}>
              Guardar borrador
            </Button>
            <Button type="submit" disabled={guardarVacante.isPending}>
              Publicar vacante
            </Button>
          </div>
        </form>

        <div className="space-y-4">
          <VistaPrevia valores={valores} />
          <Alcance criterios={criteriosDe(valores.tecnologias, valores.modalidad, valores.seniority)} />
        </div>
      </div>
    </div>
  );
}

function CampoError({ campo, mensaje }: { campo: keyof VacanteFormValues; mensaje?: string }) {
  if (!mensaje) return null;

  return (
    <p id={`vacante-${campo}-error`} className="text-destructive text-xs">
      {mensaje}
    </p>
  );
}

function VistaPrevia({ valores }: { valores: VacanteFormValues }) {
  return (
    <section aria-label="Vista previa para postulantes" className="space-y-2 rounded-lg border border-border bg-card p-4">
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Vista previa para postulantes</p>
      <p className="wrap-break-word font-semibold text-foreground">{valores.titulo || "Título del puesto"}</p>
      <p className="text-xs text-muted-foreground">{[valores.empresa || "Empresa", valores.modalidad, valores.seniority].filter(Boolean).join(" · ")}</p>
      <div className="flex flex-wrap gap-1">
        {valores.tecnologias.map((tecnologia) => (
          <TecnologiaChip key={tecnologia}>{tecnologia}</TecnologiaChip>
        ))}
      </div>
      {valores.fechaVencimiento && <p className="text-xs text-muted-foreground">Recibe postulaciones hasta el {formatearDia(valores.fechaVencimiento)}</p>}
    </section>
  );
}

function Alcance({ criterios }: { criterios: CriteriosBusqueda }) {
  const { data } = useAlcanceVacante(criterios);
  const cantidad = data?.type === EResult.SUCCESS ? data.value.cantidad : undefined;

  return (
    <section aria-label="Alcance de la publicación" className="space-y-1 rounded-lg border border-primary/30 bg-primary/5 p-4 text-xs text-muted-foreground">
      <p className="flex items-center gap-2 text-sm font-semibold text-primary">
        <Bell className="h-4 w-4" />
        Alcance de la publicación
      </p>
      {cantidad === undefined ? (
        <p>Elegí las tecnologías para ver cuántos postulantes tienen una alerta que coincide.</p>
      ) : (
        <>
          <p className="text-2xl font-bold text-foreground">{cantidad}</p>
          <p>
            {cantidad === 1 ? "postulante tiene una alerta que coincide" : "postulantes tienen una alerta que coincide"} con esta vacante. Se les notificará una única vez al
            publicar.
          </p>
          <p>Renovar la vacante más adelante no vuelve a notificar.</p>
        </>
      )}
    </section>
  );
}

function VacantePublicada({ id, titulo }: { id: string; titulo: string }) {
  return (
    <div className="mx-auto max-w-xl space-y-4 p-4 text-center sm:p-10">
      <p role="status" className="wrap-break-word text-lg font-semibold text-foreground">
        Publicaste "{titulo}"
      </p>
      <p className="text-sm text-muted-foreground">Ya recibe postulaciones, y avisamos a los postulantes con una alerta que coincide.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild variant="outline">
          <Link href={`/vacantes/${id}`}>Ver vacante</Link>
        </Button>
        <Button asChild>
          <Link href="/publicaciones">Ir a mis publicaciones</Link>
        </Button>
      </div>
    </div>
  );
}
