import type { Application, Parte } from "@/models";

/** The account that published the vacancy of a published branch. */
export const RECLUTADORA: Parte = { usuarioId: "8c1f1f0e-8f3a-4d1e-9c55-3d2a9a7e2b10", nombre: "Grace Hopper", email: "grace@example.com" };

/**
 * An external branch of Ada Lovelace (see `sessionWith`), which she manages. A published one passes
 * `responsable`; `puedeGestionar` then says whether the caller is that Recruiter.
 */
export function application(overrides: Partial<Application> = {}): Application {
  return {
    id: "b1111111-1111-4111-8111-111111111111",
    vacanteId: "11111111-1111-4111-8111-111111111111",
    company: "Mercado Libre",
    role: "Senior Frontend Engineer",
    status: "RRHH",
    cvVersion: "v2.1 — React + TypeScript",
    cvVersionId: "a2222222-2222-4222-8222-222222222222",
    appliedDate: "2024-01-01",
    lastUpdated: "2024-01-02",
    postulante: { usuarioId: "5f1c1f0e-8f3a-4d1e-9c55-3d2a9a7e2b10", nombre: "Ada Lovelace", email: "ada@example.com" },
    responsable: null,
    puedeGestionar: true,
    techStack: ["React", "TypeScript"],
    timeline: [],
    ...overrides,
  };
}
