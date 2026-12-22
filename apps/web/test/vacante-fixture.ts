import type { MiPublicacion, VacanteDetalle, VacantePublicada } from "@/models";

const RECRUITER_ID = "8c1f1f0e-8f3a-4d1e-9c55-3d2a9a7e2b10";

export function publicacion(overrides: Partial<MiPublicacion> = {}): MiPublicacion {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    titulo: "Senior Frontend Engineer",
    descripcion: "Interfaces de alto tráfico",
    tecnologiasRequeridas: ["React", "TypeScript"],
    rangoSalarial: "No especificado",
    empresaId: null,
    empresa: "Globant",
    recruiterUsuarioId: RECRUITER_ID,
    estado: "Publicada",
    modalidad: "Remoto",
    seniority: "Senior",
    fechaPublicacion: "2026-10-01T12:00:00.000Z",
    fechaVencimiento: "2099-10-30",
    fechaCierre: null,
    ramas: 0,
    ramasActivas: 0,
    ...overrides,
  };
}

export function vacanteDetalle(overrides: Partial<VacanteDetalle> = {}): VacanteDetalle {
  const { ramas: _ramas, ramasActivas: _ramasActivas, ...vacante } = publicacion();

  return { ...vacante, recruiterNombre: "Martín Suárez", admiteRamas: true, ramaPropiaId: null, ...overrides };
}

export function vacantePublicada(overrides: Partial<VacantePublicada> = {}): VacantePublicada {
  const { admiteRamas: _admiteRamas, ...vacante } = vacanteDetalle();

  return { ...vacante, ...overrides };
}
