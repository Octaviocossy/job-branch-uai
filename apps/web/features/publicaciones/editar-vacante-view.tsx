"use client";

import Link from "next/link";
import { useState } from "react";
import { useVacante } from "@/hooks/use-vacante";
import { EResult, type VacanteDetalle } from "@/models";
import { VacanteForm } from "./vacante-form";

export function EditarVacanteView({ id }: { id: string }) {
  const { data: result, isFetching, isFetchedAfterMount } = useVacante(id);

  // The form keeps its first values, so it must not start from a cached copy that is being replaced.
  if (!result || (isFetching && !isFetchedAfterMount)) {
    return <div className="p-6 text-sm text-muted-foreground">Cargando vacante…</div>;
  }

  if (result.type === EResult.ERROR) {
    return <div className="p-6 text-sm text-destructive">{result.value.getUserMessage()}</div>;
  }

  return <EditarVacante vacante={result.value} />;
}

function EditarVacante({ vacante }: { vacante: VacanteDetalle }) {
  // Decided once: publishing changes the state, and the form still has to show its confirmation.
  const [editable] = useState(vacante.estado === "Borrador");

  if (!editable) {
    return (
      <div className="space-y-2 p-6 text-sm">
        <p className="text-muted-foreground">Solo se puede editar un borrador.</p>
        <Link href="/publicaciones" className="text-primary hover:underline">
          Volver a mis publicaciones
        </Link>
      </div>
    );
  }

  return <VacanteForm borrador={vacante} />;
}
