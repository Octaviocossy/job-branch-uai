"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAddFeedback } from "@/hooks/use-add-feedback";
import { useFeedback } from "@/hooks/use-feedback";
import { type Application, type CreateFeedbackInput, createFeedbackSchema, EResult, type Feedback, type Hito } from "@/models";

interface FeedbackDialogProps {
  app: Application;
  hito: Hito;
  onClose: () => void;
}

const PUNTAJES = [
  { campo: "scoreTecnico", etiqueta: "Puntaje técnico" },
  { campo: "scoreCultura", etiqueta: "Puntaje cultural" },
] as const;

const TEXTOS = [
  { campo: "fortalezas", etiqueta: "Fortalezas" },
  { campo: "debilidades", etiqueta: "Debilidades" },
  { campo: "veredicto", etiqueta: "Veredicto" },
] as const;

/** The Feedback of one interview: the form that writes it, or what was saved, which nothing changes. */
export function FeedbackDialog({ app, hito, onClose }: FeedbackDialogProps) {
  const guardado = useFeedback(app.id, hito.id, hito.tieneFeedback);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Feedback de la entrevista</DialogTitle>
          <DialogDescription>
            {hito.tipo} del {new Date(`${hito.date}T00:00:00`).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" })}
          </DialogDescription>
        </DialogHeader>

        {!hito.tieneFeedback ? (
          <FeedbackForm app={app} hitoId={hito.id} onClose={onClose} />
        ) : !guardado.data ? (
          <p className="text-muted-foreground text-sm">Cargando feedback…</p>
        ) : guardado.data.type === EResult.ERROR ? (
          <p role="alert" className="text-destructive text-sm">
            {guardado.data.value.getUserMessage()}
          </p>
        ) : (
          <FeedbackGuardado feedback={guardado.data.value} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FeedbackForm({ app, hitoId, onClose }: { app: Application; hitoId: string; onClose: () => void }) {
  const addFeedback = useAddFeedback();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(createFeedbackSchema) });

  const guardar = (input: CreateFeedbackInput) => {
    addFeedback.mutate(
      { id: app.id, hitoId, input },
      {
        onSuccess: (result) => {
          if (result.type === EResult.SUCCESS) {
            onClose();
          }
        },
      },
    );
  };

  return (
    <form onSubmit={handleSubmit(guardar)} className="space-y-4" noValidate>
      <div className="grid grid-cols-2 gap-3">
        {PUNTAJES.map(({ campo, etiqueta }) => (
          <div key={campo} className="space-y-2">
            <Label htmlFor={`feedback-${campo}`}>{etiqueta}</Label>
            <Input id={`feedback-${campo}`} type="number" min={1} max={5} aria-invalid={Boolean(errors[campo])} {...register(campo, { valueAsNumber: true })} />
            {errors[campo] && <p className="text-destructive text-xs">{errors[campo].message}</p>}
          </div>
        ))}
      </div>

      {TEXTOS.map(({ campo, etiqueta }) => (
        <div key={campo} className="space-y-2">
          <Label htmlFor={`feedback-${campo}`}>{etiqueta}</Label>
          <Textarea id={`feedback-${campo}`} rows={3} aria-invalid={Boolean(errors[campo])} {...register(campo)} />
          {errors[campo] && <p className="text-destructive text-xs">{errors[campo].message}</p>}
        </div>
      ))}

      <div className="space-y-2">
        <Label htmlFor="feedback-habilidades">Habilidades faltantes</Label>
        <Input id="feedback-habilidades" type="text" placeholder="Separadas por coma" {...register("habilidadesFaltantes", { setValueAs: aLista })} />
        {errors.habilidadesFaltantes && <p className="text-destructive text-xs">{errors.habilidadesFaltantes.message}</p>}
      </div>

      {addFeedback.data?.type === EResult.ERROR && (
        <p role="alert" className="text-destructive text-sm">
          {addFeedback.data.value.getUserMessage()}
        </p>
      )}

      <div className="space-y-1 text-muted-foreground text-xs">
        <p>Una vez guardado no se puede modificar.</p>
        {app.responsable && <p>El candidato no lo ve.</p>}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={addFeedback.isPending}>
          {addFeedback.isPending ? "Guardando…" : "Guardar feedback"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function FeedbackGuardado({ feedback }: { feedback: Feedback }) {
  const campos = [
    ...PUNTAJES.map(({ campo, etiqueta }) => ({ etiqueta, valor: `${feedback[campo]} de 5` })),
    ...TEXTOS.map(({ campo, etiqueta }) => ({ etiqueta, valor: feedback[campo] })),
    { etiqueta: "Habilidades faltantes", valor: feedback.habilidadesFaltantes.join(", ") || "Ninguna" },
  ];

  return (
    <dl className="space-y-3">
      {campos.map(({ etiqueta, valor }) => (
        <div key={etiqueta}>
          <dt className="font-medium text-muted-foreground text-xs">{etiqueta}</dt>
          <dd className="whitespace-pre-wrap text-foreground text-sm">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The input holds text separated by commas; the form's value may already be the array. */
function aLista(value: string | string[] | undefined): string[] {
  return (Array.isArray(value) ? value : (value ?? "").split(",")).map((habilidad) => habilidad.trim()).filter(Boolean);
}
