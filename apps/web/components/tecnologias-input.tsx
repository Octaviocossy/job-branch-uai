"use client";

import { X } from "lucide-react";
import { type KeyboardEvent, useId, useState } from "react";
import { TECNOLOGIAS, type Tecnologia } from "@/models";
import { cn } from "@/utilities/tailwind.utility";

interface TecnologiasInputProps {
  id: string;
  value: Tecnologia[];
  onChange: (value: Tecnologia[]) => void;
  invalid?: boolean;
  describedBy?: string;
}

/** So that Enter after "go" adds Go, not Django. */
function relevancia(tecnologia: Tecnologia, buscado: string): number {
  const nombre = tecnologia.toLowerCase();

  if (nombre === buscado) return 0;

  return nombre.startsWith(buscado) ? 1 : 2;
}

/** Picks from the closed list only. Arrows move, Enter adds, Escape closes and Backspace on an empty text removes the last one. */
export function TecnologiasInput({ id, value, onChange, invalid = false, describedBy }: TecnologiasInputProps) {
  const listId = useId();
  const [texto, setTexto] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [activa, setActiva] = useState(0);

  const buscado = texto.trim().toLowerCase();
  const opciones = TECNOLOGIAS.filter((tecnologia) => !value.includes(tecnologia) && tecnologia.toLowerCase().includes(buscado)).sort(
    (a, b) => relevancia(a, buscado) - relevancia(b, buscado),
  );
  const visible = abierto && opciones.length > 0;
  const indice = Math.min(activa, opciones.length - 1);

  const agregar = (tecnologia: Tecnologia) => {
    onChange([...value, tecnologia]);
    setTexto("");
    setActiva(0);
  };

  const mover = (paso: number) => {
    if (!visible) {
      setAbierto(true);
      return;
    }

    setActiva((indice + paso + opciones.length) % opciones.length);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        mover(1);
        break;
      case "ArrowUp":
        event.preventDefault();
        mover(-1);
        break;
      case "Enter": {
        // Never submits the form around it.
        event.preventDefault();
        const opcion = visible ? opciones[indice] : undefined;
        if (opcion) agregar(opcion);
        break;
      }
      case "Escape":
        setAbierto(false);
        break;
      case "Backspace":
        if (texto === "" && value.length > 0) onChange(value.slice(0, -1));
        break;
    }
  };

  return (
    <div className="relative">
      <div
        className={cn(
          "flex min-h-9 flex-wrap items-center gap-1.5 rounded-md border border-input bg-background px-2 py-1 shadow-sm focus-within:ring-1 focus-within:ring-ring",
          invalid && "border-destructive",
        )}
      >
        {value.map((tecnologia) => (
          <span key={tecnologia} className="flex items-center gap-1 rounded border border-primary/40 bg-primary/10 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
            {tecnologia}
            <button
              type="button"
              aria-label={`Quitar ${tecnologia}`}
              onClick={() => onChange(value.filter((elegida) => elegida !== tecnologia))}
              className="rounded text-muted-foreground hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-expanded={visible}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={visible ? `${listId}-${indice}` : undefined}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          placeholder="Agregar tecnología…"
          value={texto}
          onChange={(event) => {
            setTexto(event.target.value);
            setActiva(0);
            setAbierto(true);
          }}
          onFocus={() => setAbierto(true)}
          onClick={() => setAbierto(true)}
          onBlur={() => setAbierto(false)}
          onKeyDown={handleKeyDown}
          className="min-w-32 flex-1 bg-transparent py-0.5 text-base placeholder:text-muted-foreground focus:outline-none sm:text-sm"
        />
      </div>
      <div
        id={listId}
        role="listbox"
        aria-label="Tecnologías"
        hidden={!visible}
        className="absolute z-20 mt-1 max-h-52 w-full overflow-y-auto rounded-md border border-border bg-card p-1 shadow-md"
      >
        {opciones.map((tecnologia, posicion) => (
          // The keyboard drives the list from the input, which keeps the focus.
          // biome-ignore lint/a11y/useFocusableInteractive: focus stays on the combobox (aria-activedescendant)
          <div
            key={tecnologia}
            id={`${listId}-${posicion}`}
            role="option"
            aria-selected={posicion === indice}
            onMouseDown={(event) => {
              event.preventDefault();
              agregar(tecnologia);
            }}
            className={cn("cursor-pointer rounded-sm px-2 py-1 text-sm", posicion === indice ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-accent")}
          >
            {tecnologia}
          </div>
        ))}
      </div>
    </div>
  );
}
