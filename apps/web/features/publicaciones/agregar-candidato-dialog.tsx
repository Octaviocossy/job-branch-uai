"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { TecnologiaChip } from "@/components/tecnologia-chip";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAgregarCandidato } from "@/hooks/use-agregar-candidato";
import { usePostulantes } from "@/hooks/use-postulantes";
import { EResult, type MiPublicacion } from "@/models";

interface AgregarCandidatoDialogProps {
  vacante: MiPublicacion;
  onClose: () => void;
}

export function AgregarCandidatoDialog({ vacante, onClose }: AgregarCandidatoDialogProps) {
  const router = useRouter();
  const { data: result } = usePostulantes();
  const agregar = useAgregarCandidato(vacante.id);
  const [busqueda, setBusqueda] = useState("");
  const [error, setError] = useState<string | null>(null);

  const postulantes = result?.type === EResult.SUCCESS ? result.value.items : [];
  const buscado = busqueda.trim().toLowerCase();
  const visibles = postulantes.filter(({ nombre, perfil }) => [nombre, ...perfil.tecnologias].some((texto) => texto.toLowerCase().includes(buscado)));

  const handleAgregar = async (postulanteId: string) => {
    setError(null);
    const rama = await agregar.mutateAsync(postulanteId);

    if (rama.type === EResult.SUCCESS) {
      router.push(`/branches/${rama.value.id}`);
      return;
    }

    setError(rama.value.getUserMessage());
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Agregar candidato a {vacante.titulo}</DialogTitle>
          <DialogDescription>Se crea una rama con su perfil de salida y se le avisa.</DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <Label htmlFor="candidato-busqueda">Buscar por nombre o tecnología</Label>
          <Input id="candidato-busqueda" type="search" value={busqueda} onChange={(event) => setBusqueda(event.target.value)} />
        </div>

        {!result && <p className="text-muted-foreground text-sm">Cargando candidatos…</p>}
        {result?.type === EResult.ERROR && <p className="text-destructive text-sm">{result.value.getUserMessage()}</p>}
        {result?.type === EResult.SUCCESS && visibles.length === 0 && (
          <p className="text-muted-foreground text-sm">
            {postulantes.length === 0 ? "Todavía no hay candidatos con un perfil de salida." : "Ningún candidato coincide con la búsqueda."}
          </p>
        )}

        {visibles.length > 0 && (
          <ul className="max-h-72 space-y-2 overflow-y-auto">
            {visibles.map(({ usuarioId, nombre, perfil }) => (
              <li key={usuarioId} className="flex items-start justify-between gap-3 rounded-md border border-border p-3">
                <div className="min-w-0 space-y-1">
                  <p className="font-medium text-foreground text-sm">{nombre}</p>
                  <p className="text-muted-foreground text-xs">
                    {perfil.nombre} · {perfil.enfoque}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {perfil.tecnologias.map((tecnologia) => (
                      <TecnologiaChip key={tecnologia}>{tecnologia}</TecnologiaChip>
                    ))}
                  </div>
                </div>
                <Button type="button" variant="outline" size="sm" aria-label={`Agregar a ${nombre}`} disabled={agregar.isPending} onClick={() => handleAgregar(usuarioId)}>
                  Agregar
                </Button>
              </li>
            ))}
          </ul>
        )}

        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Cancelar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
