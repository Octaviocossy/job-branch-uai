import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EResult, type Hito } from "@/models";
import { application, RECLUTADORA } from "@/test/application-fixture";
import { isolateLocalStorage } from "@/test/isolated-storage";
import { ALL_POSTULANTE_CODES, RECRUITER_CODES, sessionWith } from "@/test/session-fixture";
import { renderWithClient } from "@/test/test-utils";
import { clearAuthToken, setAuthToken } from "@/utilities/auth-token.utility";

vi.mock("@/services/applications.service", () => ({
  applications_service: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    clone: vi.fn(),
    archive: vi.fn(),
    addHito: vi.fn(),
    getCv: vi.fn(),
    getFeedback: vi.fn(),
    addFeedback: vi.fn(),
  },
}));

vi.mock("@/utilities/save-file.utility", () => ({ saveAs: vi.fn() }));

vi.mock("@/services/evaluaciones.service", () => ({
  evaluaciones_service: { list: vi.fn(), plantillas: vi.fn(), asignar: vi.fn() },
}));

vi.mock("@/services/chat.service", () => ({
  chat_service: { listMessages: vi.fn(), sendMessage: vi.fn() },
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock("@/services/auth.service", () => ({
  auth_service: { me: vi.fn(), login: vi.fn(), register: vi.fn(), logout: vi.fn() },
}));

import { BranchDetailView } from "@/features/branches/branch-detail-view";
import { applications_service } from "@/services/applications.service";
import { auth_service } from "@/services/auth.service";
import { chat_service } from "@/services/chat.service";
import { evaluaciones_service } from "@/services/evaluaciones.service";
import { saveAs } from "@/utilities/save-file.utility";

const MELI = application({ id: "app-1", recruiter: { name: "Martina López", email: "martina@example.com" } });
const PUBLICADA = application({ id: "app-2", responsable: RECLUTADORA, puedeGestionar: false });

const MESSAGE_BOX = "Escribí un mensaje...";

function signInWith(codes: string[]) {
  vi.mocked(auth_service.me).mockResolvedValue({ type: EResult.SUCCESS, value: sessionWith(codes), status: 200 });
}

describe("BranchDetailView chat", () => {
  isolateLocalStorage();

  beforeEach(() => {
    // jsdom does not implement scrollTo, which the chat calls to follow the last message.
    Element.prototype.scrollTo = vi.fn();
    vi.mocked(applications_service.getById).mockReset().mockResolvedValue({ type: EResult.SUCCESS, value: MELI, status: 200 });
    vi.mocked(chat_service.listMessages).mockReset().mockResolvedValue({ type: EResult.SUCCESS, value: [], status: 200 });
    vi.mocked(auth_service.me).mockReset();
    setAuthToken("test-token");
  });

  afterEach(() => {
    clearAuthToken();
  });

  it("shows the chat with its message box to a Persona that may read and send", async () => {
    signInWith(ALL_POSTULANTE_CODES);
    renderWithClient(<BranchDetailView id="app-1" />);

    expect(await screen.findByPlaceholderText(MESSAGE_BOX)).toBeInTheDocument();
  });

  it("shows a read-only chat without chat.send", async () => {
    signInWith(ALL_POSTULANTE_CODES.filter((code) => code !== "chat.send"));
    renderWithClient(<BranchDetailView id="app-1" />);

    expect(await screen.findByText("Todavía no hay mensajes")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(MESSAGE_BOX)).not.toBeInTheDocument();
  });

  it("neither shows the chat nor requests its messages without chat.list", async () => {
    signInWith(ALL_POSTULANTE_CODES.filter((code) => code !== "chat.list"));
    renderWithClient(<BranchDetailView id="app-1" />);

    // The clone button appears once the session's permissions are loaded.
    expect(await screen.findByRole("button", { name: /Clonar/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Minimizar chat/ })).not.toBeInTheDocument();
    expect(chat_service.listMessages).not.toHaveBeenCalled();
  });
});

describe("BranchDetailView dates", () => {
  isolateLocalStorage();

  it("shows the day of the application whatever the time zone", async () => {
    vi.mocked(applications_service.getById).mockReset().mockResolvedValue({ type: EResult.SUCCESS, value: MELI, status: 200 });
    vi.mocked(chat_service.listMessages).mockReset().mockResolvedValue({ type: EResult.SUCCESS, value: [], status: 200 });
    signInWith(ALL_POSTULANTE_CODES);
    setAuthToken("test-token");

    renderWithClient(<BranchDetailView id={MELI.id} />);

    expect(await screen.findByText(/Aplicado el 1 de enero de 2024/)).toBeInTheDocument();
    clearAuthToken();
  });
});

describe("BranchDetailView by kind of branch", () => {
  isolateLocalStorage();

  beforeEach(() => {
    vi.mocked(evaluaciones_service.list).mockReset().mockResolvedValue({ type: EResult.SUCCESS, value: [], status: 200 });
    Element.prototype.scrollTo = vi.fn();
    vi.mocked(chat_service.listMessages).mockReset().mockResolvedValue({ type: EResult.SUCCESS, value: [], status: 200 });
    vi.mocked(auth_service.me).mockReset();
    setAuthToken("test-token");
  });

  afterEach(() => {
    clearAuthToken();
  });

  function show(app: typeof PUBLICADA, codes: string[]) {
    vi.mocked(applications_service.getById).mockReset().mockResolvedValue({ type: EResult.SUCCESS, value: app, status: 200 });
    signInWith(codes);
    renderWithClient(<BranchDetailView id={app.id} />);
  }

  const ACTIONS = [/Agregar hito/, /Clonar/, /Archivar/];

  it("offers no action to the Postulante of a published branch, who sees the Recruiter and can chat", async () => {
    show(PUBLICADA, ALL_POSTULANTE_CODES);

    // The message box appears once the permissions are loaded, so the absences below are not a race.
    expect(await screen.findByPlaceholderText(MESSAGE_BOX)).toBeInTheDocument();
    for (const name of ACTIONS) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }
    expect(screen.getByRole("heading", { name: "Reclutador" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: RECLUTADORA.email })).toHaveAttribute("href", `mailto:${RECLUTADORA.email}`);
  });

  const LINKEDIN = "https://www.linkedin.com/in/grace";

  it("links the Recruiter's LinkedIn as they wrote it, for the Postulante", async () => {
    show({ ...PUBLICADA, responsable: { ...RECLUTADORA, linkedin: LINKEDIN } }, ALL_POSTULANTE_CODES);

    expect(await screen.findByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", LINKEDIN);
  });

  it("shows the Recruiter no LinkedIn beside the Postulante", async () => {
    show({ ...PUBLICADA, puedeGestionar: true, responsable: { ...RECLUTADORA, linkedin: LINKEDIN } }, RECRUITER_CODES);

    expect(await screen.findByRole("heading", { name: "Postulante" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "LinkedIn" })).not.toBeInTheDocument();
  });

  it("adds the protocol to the typed contact's LinkedIn of an external branch", async () => {
    show({ ...MELI, recruiter: { name: "Martina López", linkedin: "linkedin.com/in/martina" } }, ALL_POSTULANTE_CODES);

    expect(await screen.findByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", "https://linkedin.com/in/martina");
  });

  it("offers every action to the responsible Recruiter, who sees the Postulante", async () => {
    show({ ...PUBLICADA, puedeGestionar: true }, RECRUITER_CODES);

    for (const name of ACTIONS) {
      expect(await screen.findByRole("button", { name })).toBeInTheDocument();
    }
    expect(screen.getByRole("heading", { name: "Postulante" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ada@example.com" })).toHaveAttribute("href", "mailto:ada@example.com");
    expect(screen.queryByText(RECLUTADORA.email)).not.toBeInTheDocument();
  });

  it("offers every action to the Postulante of an external branch, with the typed contact", async () => {
    show(MELI, ALL_POSTULANTE_CODES);

    for (const name of ACTIONS) {
      expect(await screen.findByRole("button", { name })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "martina@example.com" })).toBeInTheDocument();
  });

  const EVALUACIONES = { name: "Evaluaciones técnicas" };

  it("shows both parties of a published branch its evaluations, and only its Recruiter assigns one", async () => {
    show(PUBLICADA, ALL_POSTULANTE_CODES);

    expect(await screen.findByRole("heading", EVALUACIONES)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Asignar evaluación técnica" })).not.toBeInTheDocument();
    expect(evaluaciones_service.list).toHaveBeenCalledWith(PUBLICADA.id, expect.anything());
  });

  it("shows no evaluations on an external branch", async () => {
    show(MELI, ALL_POSTULANTE_CODES);

    expect(await screen.findByRole("button", { name: /Clonar/ })).toBeInTheDocument();
    expect(screen.queryByRole("heading", EVALUACIONES)).not.toBeInTheDocument();
    expect(evaluaciones_service.list).not.toHaveBeenCalled();
  });

  const DE_LA_RECRUITER = { ...PUBLICADA, puedeGestionar: true };

  const hito = (tipo: Hito["tipo"], tieneFeedback = false): Hito => ({
    id: `hito-${tipo}`,
    ramaId: PUBLICADA.id,
    tipo,
    date: "2024-05-02",
    status: "RRHH",
    registradoEn: "2024-05-03T12:00:00.000Z",
    emisor: { usuarioId: RECLUTADORA.usuarioId, nombre: RECLUTADORA.nombre },
    tieneFeedback,
  });
  const CARGAR = { name: "Cargar feedback" };
  const VER = { name: "Ver feedback" };

  it("offers a Feedback on the interviews only, to whoever manages the branch", async () => {
    show({ ...DE_LA_RECRUITER, timeline: [hito("Postulación"), hito("RRHH"), hito("Entrevista Técnica"), hito("Oferta")] }, RECRUITER_CODES);

    expect(await screen.findAllByRole("button", CARGAR)).toHaveLength(2);
    expect(screen.queryByRole("button", VER)).not.toBeInTheDocument();
  });

  it("offers only to read the Feedback a Hito already has", async () => {
    vi.mocked(applications_service.getFeedback)
      .mockReset()
      .mockReturnValue(new Promise(() => {}));
    const user = userEvent.setup();
    show({ ...DE_LA_RECRUITER, timeline: [hito("RRHH", true)] }, RECRUITER_CODES);

    await user.click(await screen.findByRole("button", VER));

    expect(screen.queryByRole("button", CARGAR)).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Feedback de la entrevista" })).toBeInTheDocument();
    expect(applications_service.getFeedback).toHaveBeenCalledWith(PUBLICADA.id, "hito-RRHH", expect.anything());
  });

  it("opens the form of the Hito whose Feedback is to be written", async () => {
    const user = userEvent.setup();
    show({ ...MELI, timeline: [hito("Entrevista Técnica")] }, ALL_POSTULANTE_CODES);

    await user.click(await screen.findByRole("button", CARGAR));

    expect(screen.getByRole("dialog", { name: "Feedback de la entrevista" })).toBeInTheDocument();
    expect(screen.getByLabelText("Puntaje técnico")).toBeInTheDocument();
  });

  it("takes no new Feedback on an archived branch, and still shows the saved one", async () => {
    show({ ...MELI, archived: true, timeline: [hito("RRHH"), hito("Entrevista Técnica", true)] }, ALL_POSTULANTE_CODES);

    expect(await screen.findByRole("button", VER)).toBeInTheDocument();
    expect(screen.queryByRole("button", CARGAR)).not.toBeInTheDocument();
  });

  it("offers no Feedback button to the Postulante of a published branch", async () => {
    show({ ...PUBLICADA, timeline: [hito("RRHH"), hito("Entrevista Técnica")] }, ALL_POSTULANTE_CODES);

    // The message box appears once the permissions are loaded, so the absences below are not a race.
    expect(await screen.findByPlaceholderText(MESSAGE_BOX)).toBeInTheDocument();
    expect(screen.queryByRole("button", CARGAR)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", VER)).not.toBeInTheDocument();
  });

  it("lets the responsible Recruiter save the CV under the Postulante's name", async () => {
    const blob = new Blob(["pdf"], { type: "application/pdf" });
    vi.mocked(applications_service.getCv).mockReset().mockResolvedValue({ type: EResult.SUCCESS, value: blob, status: 200 });
    vi.mocked(saveAs).mockReset();
    const user = userEvent.setup();
    show(DE_LA_RECRUITER, RECRUITER_CODES);

    await user.click(await screen.findByRole("button", { name: "Ver CV" }));

    await waitFor(() => {
      expect(saveAs).toHaveBeenCalledWith(blob, "CV Ada Lovelace.pdf");
    });
    expect(applications_service.getCv).toHaveBeenCalledWith(PUBLICADA.id);
  });

  it("says why when the CV of the branch cannot be downloaded", async () => {
    vi.mocked(applications_service.getCv)
      .mockReset()
      .mockResolvedValue({ type: EResult.ERROR, value: { getUserMessage: () => "No encontramos lo que buscabas." } as never, status: 404 });
    const user = userEvent.setup();
    show(DE_LA_RECRUITER, RECRUITER_CODES);

    await user.click(await screen.findByRole("button", { name: "Ver CV" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("No encontramos lo que buscabas.");
  });

  it.each([
    ["the Postulante of a published branch", PUBLICADA],
    ["the Postulante of an external branch", MELI],
  ])("offers no CV to open to %s", async (_quien, app) => {
    show(app, ALL_POSTULANTE_CODES);

    // The message box appears once the permissions are loaded, so the absence below is not a race.
    expect(await screen.findByPlaceholderText(MESSAGE_BOX)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ver CV" })).not.toBeInTheDocument();
  });

  it("shows the cover letter sent with the branch, keeping its lines", async () => {
    show({ ...MELI, cartaPresentacion: "Estimados:\nMe interesa." }, ALL_POSTULANTE_CODES);

    expect(await screen.findByRole("heading", { name: "Carta de presentación" })).toBeInTheDocument();
    expect(screen.getByText(/Me interesa\./)).toHaveTextContent("Estimados: Me interesa.");
  });

  it("has no cover letter card when the version has none", async () => {
    show(MELI, ALL_POSTULANTE_CODES);

    expect(await screen.findByRole("heading", { name: "Perfil Utilizado" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Carta de presentación" })).not.toBeInTheDocument();
  });

  it("asks for a reason before archiving", async () => {
    const user = userEvent.setup();
    show(MELI, ALL_POSTULANTE_CODES);

    await user.click(await screen.findByRole("button", { name: /Archivar/ }));

    expect(screen.getByRole("dialog", { name: "Archivar postulación" })).toBeInTheDocument();
    expect(applications_service.archive).not.toHaveBeenCalled();
  });

  it("marks an archived branch beside its last status and takes no new Hito", async () => {
    show({ ...MELI, archived: true }, ALL_POSTULANTE_CODES);

    // The clone button appears once the session's permissions are loaded.
    expect(await screen.findByRole("button", { name: /Clonar/ })).toBeInTheDocument();
    expect(screen.getByText("Archivada")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Archivar/ })).toBeDisabled();
    expect(screen.queryByRole("button", { name: /Agregar hito/ })).not.toBeInTheDocument();
  });

  it("asks where the copy goes before cloning", async () => {
    const user = userEvent.setup();
    show(MELI, ALL_POSTULANTE_CODES);

    await user.click(await screen.findByRole("button", { name: /Clonar/ }));

    expect(screen.getByRole("dialog", { name: "Clonar rama" })).toBeInTheDocument();
    expect(applications_service.clone).not.toHaveBeenCalled();
  });
});
