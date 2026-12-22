"use client";

import { X } from "lucide-react";
import { type UseFormReturn, useFieldArray, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { type GuardarPregunta, MAX_OPCIONES_PREGUNTA, type Tecnologia } from "@/models";

export interface PreguntaValues {
  tipo: GuardarPregunta["tipo"];
  enunciado: string;
  /** As typed: it becomes a number when saved. */
  puntaje: string;
  tecnologia: Tecnologia | "";
  opciones: { texto: string; esCorrecta: boolean }[];
  lenguaje: string;
  rubrica: string;
  plantillaCodigo: string;
}

export interface PlantillaFormValues {
  titulo: string;
  descripcion: string;
  tecnologias: Tecnologia[];
  duracionMinutos: string;
  puntajeAprobacion: string;
  preguntas: PreguntaValues[];
}

export const opcionVacia = () => ({ texto: "", esCorrecta: false });

export function preguntaNueva(): PreguntaValues {
  return {
    tipo: "opcion_multiple",
    enunciado: "",
    puntaje: "",
    tecnologia: "",
    opciones: [opcionVacia(), opcionVacia()],
    lenguaje: "",
    rubrica: "",
    plantillaCodigo: "",
  };
}

/** What has to be fixed in one field, or in one question. */
export function Problemas({ id, mensajes }: { id: string; mensajes: string[] }) {
  if (mensajes.length === 0) return null;

  return (
    <ul id={id} className="space-y-0.5 text-destructive text-xs">
      {[...new Set(mensajes)].map((mensaje) => (
        <li key={mensaje}>{mensaje}</li>
      ))}
    </ul>
  );
}

interface PreguntaFieldsProps {
  indice: number;
  /** Stays with the question when another one is removed: its radios are grouped by it. */
  grupo: string;
  form: UseFormReturn<PlantillaFormValues>;
  /** The template's technologies, the only ones a question may measure. */
  tecnologias: Tecnologia[];
  problemas: string[];
  onQuitar: () => void;
}

export function PreguntaFields({ indice, grupo, form, tecnologias, problemas, onQuitar }: PreguntaFieldsProps) {
  const { register, control, setValue } = form;
  const opciones = useFieldArray({ control, name: `preguntas.${indice}.opciones` });
  const tipo = useWatch({ control, name: `preguntas.${indice}.tipo` });
  const elegidas = useWatch({ control, name: `preguntas.${indice}.opciones` });

  const id = (campo: string) => `pregunta-${indice}-${campo}`;

  const marcarCorrecta = (correcta: number) => {
    elegidas.forEach((_opcion, posicion) => {
      setValue(`preguntas.${indice}.opciones.${posicion}.esCorrecta`, posicion === correcta);
    });
  };

  return (
    <fieldset
      aria-describedby={problemas.length > 0 ? id("error") : undefined}
      className={`space-y-3 rounded-lg border p-4 ${problemas.length > 0 ? "border-destructive" : "border-border"}`}
    >
      <legend className="px-1 text-sm font-semibold text-foreground">Pregunta {indice + 1}</legend>
      <Problemas id={id("error")} mensajes={problemas} />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor={id("tipo")}>Tipo</Label>
          <NativeSelect id={id("tipo")} {...register(`preguntas.${indice}.tipo`)}>
            <option value="opcion_multiple">Opción múltiple</option>
            <option value="codigo">Código</option>
          </NativeSelect>
        </div>
        <div className="space-y-2">
          <Label htmlFor={id("puntaje")}>Puntaje</Label>
          <Input id={id("puntaje")} type="number" min={1} inputMode="numeric" {...register(`preguntas.${indice}.puntaje`)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor={id("tecnologia")}>Tecnología</Label>
          <NativeSelect id={id("tecnologia")} {...register(`preguntas.${indice}.tecnologia`)}>
            <option value="">Sin tecnología</option>
            {tecnologias.map((tecnologia) => (
              <option key={tecnologia}>{tecnologia}</option>
            ))}
          </NativeSelect>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor={id("enunciado")}>Enunciado</Label>
        <Textarea id={id("enunciado")} rows={3} {...register(`preguntas.${indice}.enunciado`)} />
      </div>

      {tipo === "opcion_multiple" ? (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Opciones: marcá la correcta</p>
          {opciones.fields.map((opcion, posicion) => (
            <div key={opcion.id} className="flex items-center gap-2">
              <input
                type="radio"
                name={`correcta-${grupo}`}
                aria-label={`Opción ${posicion + 1} correcta`}
                className="h-4 w-4 shrink-0 accent-primary"
                checked={elegidas[posicion]?.esCorrecta ?? false}
                onChange={() => marcarCorrecta(posicion)}
              />
              <Input aria-label={`Texto de la opción ${posicion + 1}`} {...register(`preguntas.${indice}.opciones.${posicion}.texto`)} />
              <Button type="button" variant="ghost" size="sm" aria-label={`Quitar opción ${posicion + 1}`} onClick={() => opciones.remove(posicion)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" disabled={opciones.fields.length >= MAX_OPCIONES_PREGUNTA} onClick={() => opciones.append(opcionVacia())}>
            Agregar opción
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor={id("lenguaje")}>Lenguaje</Label>
            <Input id={id("lenguaje")} {...register(`preguntas.${indice}.lenguaje`)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor={id("rubrica")}>Rúbrica</Label>
            <Textarea id={id("rubrica")} rows={3} {...register(`preguntas.${indice}.rubrica`)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor={id("codigo")}>Código inicial (opcional)</Label>
            <Textarea id={id("codigo")} rows={4} spellCheck={false} className="font-mono" {...register(`preguntas.${indice}.plantillaCodigo`)} />
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <Button type="button" variant="ghost" size="sm" aria-label={`Quitar pregunta ${indice + 1}`} onClick={onQuitar}>
          Quitar pregunta
        </Button>
      </div>
    </fieldset>
  );
}
