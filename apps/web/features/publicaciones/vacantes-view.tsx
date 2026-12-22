"use client";

import Link from "next/link";
import { useState } from "react";
import { TecnologiaChip } from "@/components/tecnologia-chip";
import { TecnologiasInput } from "@/components/tecnologias-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useVacantes } from "@/hooks/use-vacantes";
import { EResult, type Modalidad, modalidadSchema, type Seniority, senioritySchema, type Tecnologia, type VacantePublicada } from "@/models";
import { criteriosDe } from "@/utilities/criterios.utility";
import { formatearDia } from "@/utilities/date.utility";

export function VacantesView() {
  const [tecnologias, setTecnologias] = useState<Tecnologia[]>([]);
  const [modalidad, setModalidad] = useState<Modalidad | "">("");
  const [seniority, setSeniority] = useState<Seniority | "">("");
  const { data: result, isPlaceholderData } = useVacantes(criteriosDe(tecnologias, modalidad, seniority));

  const filtrando = tecnologias.length > 0 || modalidad !== "" || seniority !== "";
  const items = result?.type === EResult.SUCCESS ? result.value.items : undefined;

  const limpiar = () => {
    setTecnologias([]);
    setModalidad("");
    setSeniority("");
  };

  const contenido = () => {
    // An empty list kept from the previous filters says nothing about the current ones.
    if (!result || (isPlaceholderData && items?.length === 0)) {
      return <p className="text-sm text-muted-foreground">Cargando vacantes…</p>;
    }

    if (result.type === EResult.ERROR) {
      return (
        <p role="alert" className="text-sm text-destructive">
          {result.value.getUserMessage()}
        </p>
      );
    }

    if (result.value.items.length === 0) {
      return (
        <div className="space-y-3 rounded-lg border border-border bg-card p-10 text-center text-sm text-muted-foreground">
          <p>{filtrando ? "Ninguna vacante coincide con estos filtros" : "Todavía no hay vacantes publicadas"}</p>
          {filtrando && (
            <Button type="button" variant="outline" size="sm" onClick={limpiar}>
              Limpiar filtros
            </Button>
          )}
        </div>
      );
    }

    return (
      <ul className="space-y-3">
        {result.value.items.map((vacante) => (
          <li key={vacante.id}>
            <VacanteCard vacante={vacante} />
          </li>
        ))}
      </ul>
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Vacantes</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">Buscá entre las vacantes publicadas y postulate</p>
        </div>
        {items && (
          <p role="status" className="rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground">
            {items.length === 1 ? "1 resultado" : `${items.length} resultados`}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-4">
        <div className="md:col-span-2">
          <Label htmlFor="vacantes-tecnologias" className="sr-only">
            Tecnologías
          </Label>
          <TecnologiasInput id="vacantes-tecnologias" value={tecnologias} onChange={setTecnologias} />
        </div>
        <div>
          <Label htmlFor="vacantes-modalidad" className="sr-only">
            Modalidad
          </Label>
          <NativeSelect id="vacantes-modalidad" value={modalidad} onChange={(event) => setModalidad(event.target.value as Modalidad | "")}>
            <option value="">Modalidad: cualquiera</option>
            {modalidadSchema.options.map((opcion) => (
              <option key={opcion}>{opcion}</option>
            ))}
          </NativeSelect>
        </div>
        <div>
          <Label htmlFor="vacantes-seniority" className="sr-only">
            Seniority
          </Label>
          <NativeSelect id="vacantes-seniority" value={seniority} onChange={(event) => setSeniority(event.target.value as Seniority | "")}>
            <option value="">Seniority: cualquiera</option>
            {senioritySchema.options.map((opcion) => (
              <option key={opcion}>{opcion}</option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {contenido()}
    </div>
  );
}

function VacanteCard({ vacante }: { vacante: VacantePublicada }) {
  const { id, titulo, empresa, modalidad, seniority, tecnologiasRequeridas, recruiterNombre, fechaVencimiento, ramaPropiaId } = vacante;

  return (
    <article aria-labelledby={`vacante-${id}`} className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-0.5">
          <h2 id={`vacante-${id}`} className="wrap-break-word font-medium text-foreground">
            <Link href={`/vacantes/${id}`} className="hover:underline">
              {titulo}
            </Link>
          </h2>
          <p className="text-sm text-muted-foreground">{[empresa, modalidad, seniority].filter(Boolean).join(" · ")}</p>
        </div>
        {ramaPropiaId && (
          <Link
            href={`/branches/${ramaPropiaId}`}
            className="shrink-0 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[11px] font-medium text-emerald-500 hover:underline"
          >
            Ya te postulaste
          </Link>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {tecnologiasRequeridas.map((tecnologia) => (
          <TecnologiaChip key={tecnologia}>{tecnologia}</TecnologiaChip>
        ))}
      </div>
      <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
        <p>Publicada por {recruiterNombre}</p>
        {fechaVencimiento && <p>Vence el {formatearDia(fechaVencimiento)}</p>}
      </div>
    </article>
  );
}
