import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Feedback, Hito } from "@/models";
import { errorResult, okResult } from "@/test/api-error-fixture";
import { application, RECLUTADORA } from "@/test/application-fixture";
import { renderWithClient } from "@/test/test-utils";

vi.mock("@/services/applications.service", () => ({ applications_service: { getFeedback: vi.fn(), addFeedback: vi.fn() } }));

import { applications_service } from "@/services/applications.service";
import { FeedbackDialog } from "./feedback-dialog";

const EXTERNA = application();
const PUBLICADA = application({ responsable: RECLUTADORA });

const ENTREVISTA: Hito = {
  id: "h1",
  ramaId: EXTERNA.id,
  tipo: "Entrevista Técnica",
  date: "2024-05-02",
  status: "Entrevista Técnica",
  registradoEn: "2024-05-03T12:00:00.000Z",
  emisor: { usuarioId: RECLUTADORA.usuarioId, nombre: RECLUTADORA.nombre },
  tieneFeedback: false,
};

const GUARDADO: Feedback = {
  id: "f1",
  hitoId: ENTREVISTA.id,
  fechaEntrevista: ENTREVISTA.date,
  tipoEntrevista: "Entrevista Técnica",
  scoreTecnico: 4,
  scoreCultura: 5,
  fortalezas: "Diseñó bien la API.",
  debilidades: "Poca experiencia en producción.",
  veredicto: "Sigue en el proceso.",
  habilidadesFaltantes: ["Kubernetes", "Kafka"],
};

describe("FeedbackDialog", () => {
  const onClose = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(applications_service.addFeedback).mockResolvedValue(okResult(GUARDADO));
    vi.mocked(applications_service.getFeedback).mockResolvedValue(okResult(GUARDADO));
  });

  async function completar(user: ReturnType<typeof userEvent.setup>, { scoreTecnico = "4", habilidades = " Kubernetes , Kafka, " } = {}) {
    await user.type(screen.getByLabelText("Puntaje técnico"), scoreTecnico);
    await user.type(screen.getByLabelText("Puntaje cultural"), "5");
    await user.type(screen.getByLabelText("Fortalezas"), GUARDADO.fortalezas);
    await user.type(screen.getByLabelText("Debilidades"), GUARDADO.debilidades);
    await user.type(screen.getByLabelText("Veredicto"), GUARDADO.veredicto);

    if (habilidades) {
      await user.type(screen.getByLabelText("Habilidades faltantes"), habilidades);
    }

    await user.click(screen.getByRole("button", { name: "Guardar feedback" }));
  }

  it("saves the scores, the texts and the missing skills as a list, then closes", async () => {
    const user = userEvent.setup();
    renderWithClient(<FeedbackDialog app={EXTERNA} hito={ENTREVISTA} onClose={onClose} />);

    await completar(user);

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(applications_service.addFeedback).toHaveBeenCalledWith(EXTERNA.id, ENTREVISTA.id, {
      scoreTecnico: 4,
      scoreCultura: 5,
      fortalezas: GUARDADO.fortalezas,
      debilidades: GUARDADO.debilidades,
      veredicto: GUARDADO.veredicto,
      habilidadesFaltantes: ["Kubernetes", "Kafka"],
    });
    expect(applications_service.getFeedback).not.toHaveBeenCalled();
  });

  it("saves an empty list when no skill is missing", async () => {
    const user = userEvent.setup();
    renderWithClient(<FeedbackDialog app={EXTERNA} hito={ENTREVISTA} onClose={onClose} />);

    await completar(user, { habilidades: "" });

    await waitFor(() => expect(applications_service.addFeedback).toHaveBeenCalledWith(EXTERNA.id, ENTREVISTA.id, expect.objectContaining({ habilidadesFaltantes: [] })));
  });

  it("shows why a score of 6 is wrong and sends nothing", async () => {
    const user = userEvent.setup();
    renderWithClient(<FeedbackDialog app={EXTERNA} hito={ENTREVISTA} onClose={onClose} />);

    await completar(user, { scoreTecnico: "6" });

    expect(await screen.findByText("Ingresá un puntaje del 1 al 5")).toBeInTheDocument();
    expect(applications_service.addFeedback).not.toHaveBeenCalled();
  });

  it("warns that it cannot be changed, and on a published branch that the candidate does not see it", () => {
    renderWithClient(<FeedbackDialog app={PUBLICADA} hito={ENTREVISTA} onClose={onClose} />);

    expect(screen.getByText("Una vez guardado no se puede modificar.")).toBeInTheDocument();
    expect(screen.getByText("El candidato no lo ve.")).toBeInTheDocument();
  });

  it("says nothing about a candidate on an external branch", () => {
    renderWithClient(<FeedbackDialog app={EXTERNA} hito={ENTREVISTA} onClose={onClose} />);

    expect(screen.queryByText("El candidato no lo ve.")).not.toBeInTheDocument();
  });

  it("shows a saved Feedback as text, with nothing to submit", async () => {
    renderWithClient(<FeedbackDialog app={PUBLICADA} hito={{ ...ENTREVISTA, tieneFeedback: true }} onClose={onClose} />);

    expect(await screen.findByText("Diseñó bien la API.")).toBeInTheDocument();
    expect(screen.getByText("4 de 5")).toBeInTheDocument();
    expect(screen.getByText("5 de 5")).toBeInTheDocument();
    expect(screen.getByText("Kubernetes, Kafka")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Guardar feedback" })).not.toBeInTheDocument();
    expect(applications_service.getFeedback).toHaveBeenCalledWith(PUBLICADA.id, ENTREVISTA.id, expect.anything());
  });

  it("shows why the API refused and stays open", async () => {
    vi.mocked(applications_service.addFeedback).mockResolvedValue(errorResult(409, { codigo: "FEEDBACK_EXISTENTE", message: "Este hito ya tiene su feedback." }));
    const user = userEvent.setup();
    renderWithClient(<FeedbackDialog app={EXTERNA} hito={ENTREVISTA} onClose={onClose} />);

    await completar(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("Este hito ya tiene su feedback.");
    expect(onClose).not.toHaveBeenCalled();
  });
});
