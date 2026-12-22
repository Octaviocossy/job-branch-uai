import type { CvVersion } from "@/models";

export function cvVersion(overrides: Partial<CvVersion> = {}): CvVersion {
  return {
    id: "a1111111-1111-4111-8111-111111111111",
    name: "v1.0",
    focus: "Backend",
    tags: [],
    esPerfilSalida: false,
    estado: "disponible",
    tamanioBytes: 100,
    createdAt: "2026-01-01",
    rendimiento: { applications: 0, interviews: 0 },
    snapshotVacanteId: null,
    archivoNombre: null,
    cartaPresentacion: null,
    ...overrides,
  };
}
