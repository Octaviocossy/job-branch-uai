import type { PersonaTipo } from "@repo/models";

/**
 * The Persona hierarchy as the deliverable's class diagram draws it (ADR-0101). Nothing builds these classes yet: the
 * application reads a Persona as the `@repo/models` union discriminated on `tipo`.
 */
export abstract class Persona {
  constructor(
    public readonly id: string,
    public readonly usuarioId: string,
    public readonly puestoCorporativo: string | null,
  ) {}

  abstract get tipo(): PersonaTipo;
}

export class Recruiter extends Persona {
  constructor(
    id: string,
    usuarioId: string,
    puestoCorporativo: string | null,
    public readonly perNombre: string,
    public readonly perApellido: string,
    public readonly fechaContratacion: string,
    public readonly linkedin: string | null,
  ) {
    super(id, usuarioId, puestoCorporativo);
  }

  get tipo(): "recruiter" {
    return "recruiter";
  }
}

export class Postulante extends Persona {
  constructor(
    id: string,
    usuarioId: string,
    puestoCorporativo: string | null,
    public readonly habilidadesMaster: string[],
  ) {
    super(id, usuarioId, puestoCorporativo);
  }

  get tipo(): "postulante" {
    return "postulante";
  }
}

/** SPEC 18.10 third Persona subtype; only the seed creates one (invariant 2). */
export class Administrador extends Persona {
  get tipo(): "administrador" {
    return "administrador";
  }
}
