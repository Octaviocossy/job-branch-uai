import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { plantillaTest } from "@/test/plantilla-fixture";
import { RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/auth.service", () => ({ auth_service: { me: vi.fn() } }));
vi.mock("@/services/plantillas.service", () => ({ plantillas_service: { create: vi.fn(), update: vi.fn(), publicar: vi.fn() } }));

import { auth_service } from "@/services/auth.service";
import { plantillas_service } from "@/services/plantillas.service";
import { PlantillaForm } from "./plantilla-form";

const BORRADOR = plantillaTest({ estado: "Borrador", fechaPublicacion: null });
const PUBLICADA = plantillaTest();

const pregunta = (numero: number) => within(screen.getByRole("group", { name: `Pregunta ${numero}` }));
const boton = (nombre: string) => screen.findByRole("button", { name: nombre });

function completarDatos() {
  fireEvent.change(screen.getByLabelText("Título"), { target: { value: "React avanzado" } });
  fireEvent.change(screen.getByLabelText("Duración (min)"), { target: { value: "45" } });
  fireEvent.change(screen.getByLabelText("Puntaje de aprobación"), { target: { value: "12" } });
}

describe("PlantillaForm", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.resetAllMocks();
    setAuthToken("test-token");
    vi.mocked(auth_service.me).mockResolvedValue(okResult(sessionWith(RECRUITER_CODES)));
  });

  it("sends an incomplete draft, and updates that same draft the next time", async () => {
    const user = userEvent.setup();
    vi.mocked(plantillas_service.create).mockResolvedValue(okResult(BORRADOR));
    vi.mocked(plantillas_service.update).mockResolvedValue(okResult(BORRADOR));
    renderWithClient(<PlantillaForm />);

    const guardar = await boton("Guardar borrador");
    completarDatos();
    await user.click(screen.getByRole("button", { name: "Agregar pregunta" }));
    fireEvent.change(pregunta(1).getByLabelText("Enunciado"), { target: { value: "¿Qué hook memoriza un valor?" } });
    fireEvent.change(pregunta(1).getByLabelText("Puntaje"), { target: { value: "5" } });
    await user.click(guardar);

    expect(await screen.findByRole("status")).toHaveTextContent("Borrador guardado");
    expect(plantillas_service.create).toHaveBeenCalledWith({
      titulo: "React avanzado",
      descripcion: null,
      tecnologias: [],
      duracionMinutos: 45,
      puntajeAprobacion: 12,
      // The two blank options are not sent.
      preguntas: [{ tipo: "opcion_multiple", enunciado: "¿Qué hook memoriza un valor?", puntaje: 5, tecnologia: null, opciones: [] }],
    });

    await user.click(guardar);
    expect(plantillas_service.update).toHaveBeenCalledWith(BORRADOR.id, expect.objectContaining({ titulo: "React avanzado" }));
    expect(plantillas_service.create).toHaveBeenCalledTimes(1);
  });

  it("marks what a draft cannot be saved without, and sends nothing", async () => {
    const user = userEvent.setup();
    renderWithClient(<PlantillaForm />);

    await user.click(await boton("Guardar borrador"));

    for (const label of ["Título", "Duración (min)", "Puntaje de aprobación"]) {
      expect(screen.getByLabelText(label)).toHaveAttribute("aria-invalid", "true");
    }
    expect(plantillas_service.create).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Título"), "R");
    expect(screen.getByLabelText("Título")).toHaveAttribute("aria-invalid", "false");
    expect(screen.getByLabelText("Duración (min)")).toHaveAttribute("aria-invalid", "true");
  });

  it("publishes a template with both kinds of question, saving it first", async () => {
    const user = userEvent.setup();
    vi.mocked(plantillas_service.create).mockResolvedValue(okResult(BORRADOR));
    vi.mocked(plantillas_service.publicar).mockResolvedValue(okResult(PUBLICADA));
    renderWithClient(<PlantillaForm />);

    const publicar = await boton("Publicar");
    completarDatos();
    await user.type(screen.getByRole("combobox", { name: "Tecnologías" }), "react{Enter}typesc{Enter}");

    await user.click(screen.getByRole("button", { name: "Agregar pregunta" }));
    fireEvent.change(pregunta(1).getByLabelText("Enunciado"), { target: { value: "¿Qué hook memoriza un valor?" } });
    fireEvent.change(pregunta(1).getByLabelText("Puntaje"), { target: { value: "5" } });
    await user.selectOptions(pregunta(1).getByLabelText("Tecnología"), "React");
    fireEvent.change(pregunta(1).getByLabelText("Texto de la opción 1"), { target: { value: "useRef" } });
    fireEvent.change(pregunta(1).getByLabelText("Texto de la opción 2"), { target: { value: "useMemo" } });
    await user.click(pregunta(1).getByRole("radio", { name: "Opción 1 correcta" }));
    await user.click(pregunta(1).getByRole("radio", { name: "Opción 2 correcta" }));

    await user.click(screen.getByRole("button", { name: "Agregar pregunta" }));
    await user.selectOptions(pregunta(2).getByLabelText("Tipo"), "Código");
    fireEvent.change(pregunta(2).getByLabelText("Enunciado"), { target: { value: "Tipá un reducer" } });
    fireEvent.change(pregunta(2).getByLabelText("Puntaje"), { target: { value: "15" } });
    fireEvent.change(pregunta(2).getByLabelText("Lenguaje"), { target: { value: "TypeScript" } });
    fireEvent.change(pregunta(2).getByLabelText("Rúbrica"), { target: { value: "Usa una unión discriminada" } });
    expect(screen.getByText("/ 20 pts")).toBeInTheDocument();

    await user.click(publicar);

    expect(await screen.findByRole("status")).toHaveTextContent("Plantilla publicada");
    expect(plantillas_service.create).toHaveBeenCalledWith(
      expect.objectContaining({
        tecnologias: ["React", "TypeScript"],
        preguntas: [
          {
            tipo: "opcion_multiple",
            enunciado: "¿Qué hook memoriza un valor?",
            puntaje: 5,
            tecnologia: "React",
            opciones: [
              { texto: "useRef", esCorrecta: false },
              { texto: "useMemo", esCorrecta: true },
            ],
          },
          {
            tipo: "codigo",
            enunciado: "Tipá un reducer",
            puntaje: 15,
            tecnologia: null,
            lenguaje: "TypeScript",
            rubrica: "Usa una unión discriminada",
            plantillaCodigo: null,
          },
        ],
      }),
    );
    expect(plantillas_service.publicar).toHaveBeenCalledWith(BORRADOR.id);
    // It is active now: there is nothing left to publish.
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Publicar" })).not.toBeInTheDocument();
  });

  it("marks the question a refused publication points to, and keeps the saved draft", async () => {
    const user = userEvent.setup();
    vi.mocked(plantillas_service.update).mockResolvedValue(okResult(BORRADOR));
    vi.mocked(plantillas_service.publicar).mockResolvedValue(
      errorResult(400, {
        codigo: "PLANTILLA_INCOMPLETA",
        message: "La plantilla no cumple las condiciones para estar publicada",
        problemas: [
          { campo: "preguntas.1", mensaje: "Escribí la rúbrica" },
          { campo: "puntajeAprobacion", mensaje: "El puntaje de aprobación no puede superar los 20 puntos de la plantilla" },
        ],
      }),
    );
    renderWithClient(<PlantillaForm plantilla={BORRADOR} />);

    await user.click(await boton("Publicar"));

    expect(await screen.findByRole("alert")).toHaveTextContent("La plantilla no cumple las condiciones");
    expect(screen.getByRole("status")).toHaveTextContent("Borrador guardado");
    expect(screen.getByRole("group", { name: "Pregunta 2" })).toHaveAccessibleDescription("Escribí la rúbrica");
    expect(screen.getByRole("group", { name: "Pregunta 1" })).not.toHaveAccessibleDescription();
    expect(screen.getByLabelText("Puntaje de aprobación")).toHaveAttribute("aria-invalid", "true");
    expect(plantillas_service.create).not.toHaveBeenCalled();

    await user.type(pregunta(2).getByLabelText("Rúbrica"), " y sin any");
    expect(screen.getByRole("group", { name: "Pregunta 2" })).not.toHaveAccessibleDescription();
  });

  it("offers only Guardar cambios on an active template, and marks what would stop being publishable", async () => {
    const user = userEvent.setup();
    vi.mocked(plantillas_service.update).mockResolvedValue(
      errorResult(400, {
        codigo: "PLANTILLA_INCOMPLETA",
        message: "La plantilla no cumple las condiciones para estar publicada",
        problemas: [{ campo: "preguntas", mensaje: "Agregá al menos una pregunta" }],
      }),
    );
    renderWithClient(<PlantillaForm plantilla={PUBLICADA} />);

    const guardar = await boton("Guardar cambios");
    expect(screen.queryByRole("button", { name: "Publicar" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar borrador" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Quitar pregunta 2" }));
    await user.click(screen.getByRole("button", { name: "Quitar pregunta 1" }));
    await user.click(guardar);

    expect(await screen.findByText("Agregá al menos una pregunta")).toBeInTheDocument();
    expect(plantillas_service.update).toHaveBeenCalledWith(PUBLICADA.id, expect.objectContaining({ preguntas: [] }));
  });

  it("clears a removed technology from the questions that had it", async () => {
    const user = userEvent.setup();
    vi.mocked(plantillas_service.update).mockResolvedValue(okResult(BORRADOR));
    renderWithClient(<PlantillaForm plantilla={BORRADOR} />);

    const guardar = await boton("Guardar borrador");
    expect(pregunta(1).getByLabelText("Tecnología")).toHaveValue("React");
    await user.click(screen.getByRole("button", { name: "Quitar React" }));

    expect(pregunta(1).getByLabelText("Tecnología")).toHaveValue("");
    expect(pregunta(2).getByLabelText("Tecnología")).toHaveValue("TypeScript");

    await user.click(guardar);
    expect(plantillas_service.update).toHaveBeenCalledWith(
      BORRADOR.id,
      expect.objectContaining({ tecnologias: ["TypeScript"], preguntas: [expect.objectContaining({ tecnologia: null }), expect.objectContaining({ tecnologia: "TypeScript" })] }),
    );
  });
});
