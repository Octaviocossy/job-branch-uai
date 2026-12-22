"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { TecnologiasInput } from "@/components/tecnologias-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAccionPlantilla } from "@/hooks/use-accion-plantilla";
import { useGuardarPlantilla } from "@/hooks/use-guardar-plantilla";
import { usePermissions } from "@/hooks/use-permissions";
import { type ApiError, EResult, guardarPlantillaSchema, type PlantillaEstado, type PlantillaTest, type Tecnologia } from "@/models";
import { PlantillaEstadoBadge } from "./plantilla-estado-badge";
import { opcionVacia, type PlantillaFormValues, PreguntaFields, type PreguntaValues, Problemas, preguntaNueva } from "./pregunta-fields";

/** A field, or `preguntas.{i}` for the question at that position, and what is wrong with it. */
interface Problema {
  campo: string;
  mensaje: string;
}

const MAX_PREGUNTAS = 50;

function preguntaDe(pregunta: PlantillaTest["preguntas"][number]): PreguntaValues {
  const base = { ...preguntaNueva(), tipo: pregunta.tipo, enunciado: pregunta.enunciado, puntaje: String(pregunta.puntaje), tecnologia: pregunta.tecnologia ?? ("" as const) };

  if (pregunta.tipo === "opcion_multiple") {
    return { ...base, opciones: pregunta.opciones.map(({ texto, esCorrecta }) => ({ texto, esCorrecta })) };
  }

  return { ...base, opciones: [opcionVacia(), opcionVacia()], lenguaje: pregunta.lenguaje, rubrica: pregunta.rubrica, plantillaCodigo: pregunta.plantillaCodigo ?? "" };
}

function valoresDe(plantilla: PlantillaTest | undefined): PlantillaFormValues {
  return {
    titulo: plantilla?.titulo ?? "",
    descripcion: plantilla?.descripcion ?? "",
    tecnologias: plantilla?.tecnologias ?? [],
    duracionMinutos: plantilla ? String(plantilla.duracionMinutos) : "",
    puntajeAprobacion: plantilla ? String(plantilla.puntajeAprobacion) : "",
    preguntas: plantilla?.preguntas.map(preguntaDe) ?? [],
  };
}

/** An empty text is a missing number, not zero. */
const numero = (texto: string) => (texto.trim() === "" ? Number.NaN : Number(texto));

/** The request body, still unvalidated. An option left blank is not part of the question. */
function entradaDe({ descripcion, duracionMinutos, puntajeAprobacion, preguntas, ...resto }: PlantillaFormValues) {
  return {
    ...resto,
    descripcion: descripcion.trim() || null,
    duracionMinutos: numero(duracionMinutos),
    puntajeAprobacion: numero(puntajeAprobacion),
    preguntas: preguntas.map(({ tipo, enunciado, puntaje, tecnologia, opciones, lenguaje, rubrica, plantillaCodigo }) => {
      const base = { tipo, enunciado, puntaje: numero(puntaje), tecnologia: tecnologia || null };

      return tipo === "opcion_multiple"
        ? { ...base, opciones: opciones.filter(({ texto }) => texto.trim() !== "") }
        : { ...base, lenguaje, rubrica, plantillaCodigo: plantillaCodigo.trim() ? plantillaCodigo : null };
    }),
  };
}

function campoDe([campo, indice]: readonly PropertyKey[]): string {
  return campo === "preguntas" && typeof indice === "number" ? `preguntas.${indice}` : String(campo);
}

function esProblema(valor: unknown): valor is Problema {
  return typeof valor === "object" && valor !== null && "campo" in valor && typeof valor.campo === "string" && "mensaje" in valor && typeof valor.mensaje === "string";
}

interface PlantillaEncabezadoProps {
  titulo: string;
  version?: string;
  estado?: PlantillaEstado;
  acciones?: React.ReactNode;
}

export function PlantillaEncabezado({ titulo, version, estado, acciones }: PlantillaEncabezadoProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">
          <Link href="/plantillas" className="text-primary hover:underline">
            Banco de Tests
          </Link>{" "}
          / {version ? `Versión ${version}` : "Nueva plantilla"}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h1 className="wrap-break-word min-w-0 text-xl font-semibold text-foreground">{titulo}</h1>
          {estado && <PlantillaEstadoBadge estado={estado} />}
        </div>
      </div>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </div>
  );
}

interface PlantillaFormProps {
  /** The draft or active template to keep working on; omitted for a new one. */
  plantilla?: PlantillaTest;
  /** What else can be done with the template, shown beside its title. */
  acciones?: React.ReactNode;
}

export function PlantillaForm({ plantilla, acciones }: PlantillaFormProps) {
  const guardarPlantilla = useGuardarPlantilla();
  const accionPlantilla = useAccionPlantilla();
  const { canDo } = usePermissions();
  // A new template gets its id the first time it is saved; from then on the form updates it.
  const [guardada, setGuardada] = useState(plantilla);
  const [problemas, setProblemas] = useState<Problema[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<PlantillaFormValues>({ defaultValues: valoresDe(plantilla) });
  const { register, control, watch, getValues, setValue } = form;
  const preguntas = useFieldArray({ control, name: "preguntas" });
  const tecnologias = useWatch({ control, name: "tecnologias" });
  const puntajes = useWatch({ control, name: "preguntas" });
  const total = puntajes.reduce((suma, { puntaje }) => suma + (Number(puntaje) || 0), 0);

  // A field stops being marked as soon as it is corrected, not at the next attempt.
  useEffect(() => {
    const { unsubscribe } = watch((_valores, { name }) => {
      if (name) setProblemas((actuales) => actuales.filter(({ campo }) => name !== campo && !name.startsWith(`${campo}.`)));
    });

    return unsubscribe;
  }, [watch]);

  const activa = guardada?.estado === "Activa";
  const pendiente = guardarPlantilla.isPending || accionPlantilla.isPending;
  const puedeGuardar = canDo(guardada ? "updatePlantilla" : "createPlantilla");

  const mostrarError = (error: ApiError) => {
    const { problemas: detalle } = error.detalle;

    setProblemas(Array.isArray(detalle) ? detalle.filter(esProblema) : []);
    setFormError(error.getUserMessage());
  };

  const enviar = async (publicar: boolean) => {
    setProblemas([]);
    setAviso(null);
    setFormError(null);

    const validado = guardarPlantillaSchema.safeParse(entradaDe(getValues()));

    if (!validado.success) {
      setProblemas(validado.error.issues.map(({ path, message }) => ({ campo: campoDe(path), mensaje: message })));
      setFormError("Revisá los campos marcados");
      return;
    }

    const guardado = await guardarPlantilla.mutateAsync({ id: guardada?.id, input: validado.data });

    if (guardado.type === EResult.ERROR) {
      mostrarError(guardado.value);
      return;
    }

    setGuardada(guardado.value);

    if (!publicar) {
      setAviso(guardado.value.estado === "Activa" ? "Cambios guardados" : "Borrador guardado");
      return;
    }

    const publicado = await accionPlantilla.mutateAsync({ accion: "publicar", id: guardado.value.id });

    if (publicado.type === EResult.ERROR) {
      // The draft was saved: only its publication was refused.
      setAviso("Borrador guardado");
      mostrarError(publicado.value);
      return;
    }

    setGuardada(publicado.value);
    setAviso("Plantilla publicada");
  };

  const quitarTecnologias = (quedan: Tecnologia[]) => {
    getValues("preguntas").forEach(({ tecnologia }, indice) => {
      if (tecnologia && !quedan.includes(tecnologia)) setValue(`preguntas.${indice}.tecnologia`, "");
    });
  };

  const quitarPregunta = (indice: number) => {
    // The positions shift, so what was marked on a question no longer points to it.
    setProblemas((actuales) => actuales.filter(({ campo }) => !campo.startsWith("preguntas")));
    preguntas.remove(indice);
  };

  const de = (campo: string) => problemas.filter((problema) => problema.campo === campo).map(({ mensaje }) => mensaje);
  const marca = (campo: keyof PlantillaFormValues) => ({
    "aria-invalid": de(campo).length > 0,
    "aria-describedby": de(campo).length > 0 ? `plantilla-${campo}-error` : undefined,
  });
  const errorDe = (campo: keyof PlantillaFormValues) => <Problemas id={`plantilla-${campo}-error`} mensajes={de(campo)} />;

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <PlantillaEncabezado titulo={guardada?.titulo ?? "Nueva plantilla"} version={guardada?.version} estado={guardada?.estado} acciones={acciones} />

      {/* Enter never submits: publishing cannot be undone, so it takes its button. */}
      <form noValidate className="space-y-4 rounded-lg border border-border bg-card p-4 sm:p-5" onSubmit={(event) => event.preventDefault()}>
        <div className="space-y-2">
          <Label htmlFor="plantilla-titulo">Título</Label>
          <Input id="plantilla-titulo" {...marca("titulo")} {...register("titulo")} />
          {errorDe("titulo")}
        </div>

        <div className="space-y-2">
          <Label htmlFor="plantilla-descripcion">Descripción</Label>
          <Textarea id="plantilla-descripcion" rows={3} {...marca("descripcion")} {...register("descripcion")} />
          {errorDe("descripcion")}
        </div>

        <div className="space-y-2">
          <Label htmlFor="plantilla-tecnologias">Tecnologías</Label>
          <Controller
            control={control}
            name="tecnologias"
            render={({ field }) => (
              <TecnologiasInput
                id="plantilla-tecnologias"
                value={field.value}
                onChange={(elegidas) => {
                  quitarTecnologias(elegidas);
                  field.onChange(elegidas);
                }}
                invalid={de("tecnologias").length > 0}
                describedBy={de("tecnologias").length > 0 ? "plantilla-tecnologias-error" : undefined}
              />
            )}
          />
          {errorDe("tecnologias")}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="plantilla-duracionMinutos">Duración (min)</Label>
            <Input id="plantilla-duracionMinutos" type="number" min={1} inputMode="numeric" {...marca("duracionMinutos")} {...register("duracionMinutos")} />
            {errorDe("duracionMinutos")}
          </div>
          <div className="space-y-2">
            <Label htmlFor="plantilla-puntajeAprobacion">Puntaje de aprobación</Label>
            <div className="flex items-center gap-2">
              <Input id="plantilla-puntajeAprobacion" type="number" min={1} inputMode="numeric" {...marca("puntajeAprobacion")} {...register("puntajeAprobacion")} />
              <span className="shrink-0 text-sm text-muted-foreground">/ {total} pts</span>
            </div>
            {errorDe("puntajeAprobacion")}
          </div>
        </div>

        <div className="space-y-4 border-t border-border pt-4">
          <h2 className="text-sm font-semibold text-foreground">Preguntas</h2>
          {preguntas.fields.map((pregunta, indice) => (
            <PreguntaFields
              key={pregunta.id}
              grupo={pregunta.id}
              indice={indice}
              form={form}
              tecnologias={tecnologias}
              problemas={de(`preguntas.${indice}`)}
              onQuitar={() => quitarPregunta(indice)}
            />
          ))}
          {errorDe("preguntas")}
          <Button type="button" variant="outline" disabled={preguntas.fields.length >= MAX_PREGUNTAS} onClick={() => preguntas.append(preguntaNueva())}>
            <Plus className="h-4 w-4" />
            Agregar pregunta
          </Button>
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
          <Button asChild variant="ghost">
            <Link href="/plantillas">Volver</Link>
          </Button>
          {activa ? (
            puedeGuardar && (
              <Button type="button" disabled={pendiente} onClick={() => enviar(false)}>
                Guardar cambios
              </Button>
            )
          ) : (
            <>
              {puedeGuardar && (
                <Button type="button" variant="outline" disabled={pendiente} onClick={() => enviar(false)}>
                  Guardar borrador
                </Button>
              )}
              {puedeGuardar && canDo("publishPlantilla") && (
                <Button type="button" disabled={pendiente} onClick={() => enviar(true)}>
                  Publicar
                </Button>
              )}
            </>
          )}
        </div>
      </form>
    </div>
  );
}
