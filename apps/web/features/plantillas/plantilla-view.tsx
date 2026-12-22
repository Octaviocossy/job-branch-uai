"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { TecnologiaChip } from "@/components/tecnologia-chip";
import { Button } from "@/components/ui/button";
import { useAccionPlantilla } from "@/hooks/use-accion-plantilla";
import { usePermissions } from "@/hooks/use-permissions";
import { usePlantilla } from "@/hooks/use-plantilla";
import { EResult, type PlantillaTest, type PreguntaModel } from "@/models";
import { PlantillaEncabezado, PlantillaForm } from "./plantilla-form";

export function PlantillaView({ id }: { id: string }) {
  const { data: result, isFetching, isFetchedAfterMount } = usePlantilla(id);

  // The form keeps its first values, so it must not start from a cached copy that is being replaced.
  if (!result || (isFetching && !isFetchedAfterMount)) {
    return <div className="p-6 text-sm text-muted-foreground">Cargando plantilla…</div>;
  }

  if (result.type === EResult.ERROR) {
    return <div className="p-6 text-sm text-destructive">{result.value.getUserMessage()}</div>;
  }

  const plantilla = result.value;

  // Once assigned it is not edited either: a new version is derived from it.
  if (plantilla.estado === "Archivada" || plantilla.evaluaciones > 0) {
    return <PlantillaSoloLectura plantilla={plantilla} acciones={<Acciones plantilla={plantilla} />} />;
  }

  return <PlantillaForm key={plantilla.id} plantilla={plantilla} acciones={(guardada) => <Acciones plantilla={guardada} />} />;
}

/** A new template: once saved, it can be discarded, archived or derived without opening it again. */
export function NuevaPlantillaView() {
  const router = useRouter();

  // This screen has no read-only form, so an archived template moves to its own.
  return <PlantillaForm acciones={(guardada) => <Acciones plantilla={guardada} onArchivada={() => router.replace(`/plantillas/${guardada.id}`)} />} />;
}

type Confirmacion = "archivar" | "descartar";

const CONFIRMACIONES: Record<Confirmacion, { titulo: string; description: string; confirmLabel: string }> = {
  archivar: {
    titulo: "Archivar",
    description: "La plantilla deja de ofrecerse y no puede volver a activarse ni editarse. Para volver a usarla, derivá una nueva versión.",
    confirmLabel: "Archivar plantilla",
  },
  descartar: { titulo: "Descartar", description: "El borrador se elimina y no puede recuperarse.", confirmLabel: "Descartar borrador" },
};

interface AccionesProps {
  plantilla: PlantillaTest;
  onArchivada?: () => void;
}

/** Only what the state allows: the API refuses the rest. */
function Acciones({ plantilla: { id, titulo, estado }, onArchivada }: AccionesProps) {
  const router = useRouter();
  const accionPlantilla = useAccionPlantilla();
  const { canDo } = usePermissions();
  const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null);
  const [error, setError] = useState<string | null>(null);

  const ejecutar = async (accion: "derivar" | Confirmacion) => {
    setError(null);
    const result = await accionPlantilla.mutateAsync({ accion, id });

    if (result.type === EResult.ERROR) {
      setError(result.value.getUserMessage());
      return;
    }

    setConfirmacion(null);

    if (accion === "descartar") {
      router.push("/plantillas");
    } else if (accion === "derivar" && result.value) {
      router.push(`/plantillas/${result.value.id}`);
    } else if (accion === "archivar") {
      onArchivada?.();
    }
  };

  const confirmar = (accion: Confirmacion) => {
    setError(null);
    setConfirmacion(accion);
  };

  return (
    <>
      {estado !== "Borrador" && canDo("derivePlantilla") && (
        <Button type="button" variant="outline" disabled={accionPlantilla.isPending} onClick={() => ejecutar("derivar")}>
          Derivar nueva versión
        </Button>
      )}
      {estado === "Activa" && canDo("archivePlantilla") && (
        <Button type="button" variant="outline" onClick={() => confirmar("archivar")}>
          Archivar
        </Button>
      )}
      {estado === "Borrador" && canDo("discardPlantilla") && (
        <Button type="button" variant="outline" onClick={() => confirmar("descartar")}>
          Descartar
        </Button>
      )}

      {/* A refused derivation has no dialog to say why. */}
      {error && !confirmacion && (
        <p role="alert" className="w-full text-destructive text-sm">
          {error}
        </p>
      )}
      {confirmacion && (
        <ConfirmDialog
          title={`${CONFIRMACIONES[confirmacion].titulo} "${titulo}"`}
          description={CONFIRMACIONES[confirmacion].description}
          confirmLabel={CONFIRMACIONES[confirmacion].confirmLabel}
          pending={accionPlantilla.isPending}
          error={error}
          onConfirm={() => ejecutar(confirmacion)}
          onClose={() => {
            setError(null);
            setConfirmacion(null);
          }}
        />
      )}
    </>
  );
}

function PlantillaSoloLectura({ plantilla, acciones }: { plantilla: PlantillaTest; acciones: React.ReactNode }) {
  const { titulo, version, estado, descripcion, tecnologias, duracionMinutos, puntajeAprobacion, puntajeTotal, preguntas } = plantilla;
  const motivo =
    estado === "Archivada"
      ? "Una plantilla archivada no se puede editar ni volver a activar."
      : "La plantilla ya tiene evaluaciones asignadas y no se puede editar. Para cambiarla, derivá una nueva versión.";

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <PlantillaEncabezado titulo={titulo} version={version} estado={estado} acciones={acciones} />

      <div className="space-y-3 rounded-lg border border-border bg-card p-4 sm:p-5">
        <p className="text-sm text-muted-foreground">{motivo}</p>
        {descripcion && <p className="wrap-break-word whitespace-pre-wrap text-sm text-foreground">{descripcion}</p>}
        <div className="flex flex-wrap gap-1">
          {tecnologias.map((tecnologia) => (
            <TecnologiaChip key={tecnologia}>{tecnologia}</TecnologiaChip>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          {duracionMinutos} min · corte {puntajeAprobacion} / {puntajeTotal} pts
        </p>
      </div>

      <ol aria-label="Preguntas" className="space-y-3">
        {preguntas.map((pregunta, indice) => (
          <PreguntaSoloLectura key={pregunta.id} pregunta={pregunta} numero={indice + 1} />
        ))}
      </ol>
    </div>
  );
}

function PreguntaSoloLectura({ pregunta, numero }: { pregunta: PreguntaModel; numero: number }) {
  return (
    <li className="space-y-2 rounded-lg border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">
        Pregunta {numero} · {pregunta.tipo === "codigo" ? "Código" : "Opción múltiple"} · {pregunta.puntaje} pts · {pregunta.tecnologia ?? "Sin tecnología"}
      </p>
      <p className="wrap-break-word whitespace-pre-wrap text-sm text-foreground">{pregunta.enunciado}</p>
      {pregunta.tipo === "opcion_multiple" ? (
        <ul className="space-y-1 text-sm text-muted-foreground">
          {pregunta.opciones.map((opcion) => (
            <li key={opcion.id} className="wrap-break-word">
              {opcion.texto}
              {opcion.esCorrecta && <span className="ml-2 text-emerald-500 text-xs">Correcta</span>}
            </li>
          ))}
        </ul>
      ) : (
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>Lenguaje: {pregunta.lenguaje}</p>
          <p className="wrap-break-word whitespace-pre-wrap">Rúbrica: {pregunta.rubrica}</p>
          {pregunta.plantillaCodigo && <pre className="overflow-x-auto rounded-md bg-secondary p-3 font-mono text-xs">{pregunta.plantillaCodigo}</pre>}
        </div>
      )}
    </li>
  );
}
