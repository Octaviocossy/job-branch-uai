"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { TecnologiaChip } from "@/components/tecnologia-chip";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { PLANTILLA_ESTADO_CONFIG } from "@/config/plantilla-estado.config";
import { usePermissions } from "@/hooks/use-permissions";
import { usePlantillas } from "@/hooks/use-plantillas";
import { EResult, type PlantillaResumen, TECNOLOGIAS } from "@/models";
import { cn } from "@/utilities/tailwind.utility";
import { PlantillaEstadoBadge } from "./plantilla-estado-badge";

function porEstadoYTitulo(a: PlantillaResumen, b: PlantillaResumen): number {
  return PLANTILLA_ESTADO_CONFIG[a.estado].orden - PLANTILLA_ESTADO_CONFIG[b.estado].orden || a.titulo.localeCompare(b.titulo, "es");
}

export function BancoTestsView() {
  const plantillasQuery = usePlantillas();
  const { canDo } = usePermissions();
  const [tecnologia, setTecnologia] = useState("");

  if (plantillasQuery.isPending || !plantillasQuery.data) {
    return <div className="p-6 text-sm text-muted-foreground">Cargando banco de tests…</div>;
  }

  const result = plantillasQuery.data;

  if (result.type === EResult.ERROR) {
    return <div className="p-6 text-sm text-destructive">{result.value.getUserMessage()}</div>;
  }

  const plantillas = result.value;
  const activas = plantillas.filter(({ estado }) => estado === "Activa");
  const borradores = plantillas.filter(({ estado }) => estado === "Borrador").length;
  const cubiertas = new Set(activas.flatMap(({ tecnologias }) => tecnologias)).size;
  const generadas = plantillas.reduce((total, { evaluaciones }) => total + evaluaciones, 0);
  const presentes = TECNOLOGIAS.filter((opcion) => plantillas.some(({ tecnologias }) => tecnologias.includes(opcion)));
  const visibles = plantillas.filter(({ tecnologias }) => tecnologia === "" || tecnologias.some((propia) => propia === tecnologia)).sort(porEstadoYTitulo);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Banco de Tests</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">Catálogo de plantillas de evaluación técnica</p>
        </div>
        {canDo("createPlantilla") && (
          <Button asChild>
            <Link href="/plantillas/nueva">
              <Plus className="h-4 w-4" />
              Nueva plantilla
            </Link>
          </Button>
        )}
      </div>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Contador label="Plantillas activas" valor={activas.length} className="text-emerald-500" />
        <Contador label="En borrador" valor={borradores} className="text-amber-500" />
        <Contador label="Tecnologías cubiertas" valor={cubiertas} className="text-blue-400" />
        <Contador label="Evaluaciones generadas" valor={generadas} className="text-purple-400" />
      </dl>

      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor="banco-tecnologia">Tecnología</Label>
        <NativeSelect id="banco-tecnologia" className="w-auto min-w-48" value={tecnologia} onChange={(event) => setTecnologia(event.target.value)}>
          <option value="">Todas</option>
          {presentes.map((opcion) => (
            <option key={opcion}>{opcion}</option>
          ))}
        </NativeSelect>
      </div>

      {visibles.length === 0 ? (
        <p className="rounded-lg border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          {plantillas.length === 0 ? "Todavía no hay ninguna plantilla" : "No hay plantillas con esta tecnología"}
        </p>
      ) : (
        <ul aria-label="Plantillas" className="divide-y divide-border rounded-lg border border-border bg-card">
          {visibles.map((plantilla) => (
            <Fila key={plantilla.id} plantilla={plantilla} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Contador({ label, valor, className }: { label: string; valor: number; className: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("text-2xl font-bold", className)}>{valor}</dd>
    </div>
  );
}

function Fila({ plantilla }: { plantilla: PlantillaResumen }) {
  const { id, titulo, version, estado, tecnologias, cantidadPreguntas, duracionMinutos, puntajeAprobacion } = plantilla;

  return (
    <li className={cn("flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4", estado === "Archivada" && "opacity-60")}>
      <div className="min-w-0 flex-1 space-y-1">
        <Link href={`/plantillas/${id}`} className="wrap-break-word font-medium text-foreground hover:underline">
          {titulo}
        </Link>
        <div className="flex flex-wrap gap-1">
          {tecnologias.map((opcion) => (
            <TecnologiaChip key={opcion}>{opcion}</TecnologiaChip>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          {cantidadPreguntas} {cantidadPreguntas === 1 ? "pregunta" : "preguntas"} · {duracionMinutos} min · corte {puntajeAprobacion}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <span className="font-mono text-xs text-muted-foreground">v{version}</span>
        <PlantillaEstadoBadge estado={estado} />
      </div>
    </li>
  );
}
