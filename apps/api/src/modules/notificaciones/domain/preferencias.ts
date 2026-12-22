import { esObligatoria, type GuardarPreferenciasInput, type NotificacionTipo, type PersonaTipo, type PreferenciaNotificacion, TIPOS_POR_ROL } from "@repo/models";

export class PreferenciaInvalidaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PreferenciaInvalidaError";
  }
}

export function preferenciasPorDefecto(rol: PersonaTipo): PreferenciaNotificacion[] {
  return TIPOS_POR_ROL[rol].map((tipo) => ({ tipo, habilitada: true, recibirEmail: false, obligatoria: esObligatoria(rol, tipo) }));
}

/** One preference per tipo of the role: the stored one, or its default when none is stored. */
export function resolverPreferencias(rol: PersonaTipo, guardadas: readonly PreferenciaNotificacion[]): PreferenciaNotificacion[] {
  return preferenciasPorDefecto(rol).map((porDefecto) => {
    const guardada = guardadas.find((candidata) => candidata.tipo === porDefecto.tipo);

    return guardada ? { ...porDefecto, habilitada: guardada.habilitada || porDefecto.obligatoria, recibirEmail: guardada.recibirEmail } : porDefecto;
  });
}

/** The current preferences with the requested changes, once they are allowed for the role. */
export function aplicarCambios(rol: PersonaTipo, actuales: readonly PreferenciaNotificacion[], cambios: GuardarPreferenciasInput): PreferenciaNotificacion[] {
  const delRol: readonly NotificacionTipo[] = TIPOS_POR_ROL[rol];

  for (const { tipo, habilitada } of cambios) {
    if (!delRol.includes(tipo)) {
      throw new PreferenciaInvalidaError(`Tu rol no recibe notificaciones de tipo ${tipo}`);
    }

    if (!habilitada && esObligatoria(rol, tipo)) {
      throw new PreferenciaInvalidaError(`Las notificaciones de tipo ${tipo} son obligatorias para tu rol`);
    }
  }

  return actuales.map((actual) => ({ ...actual, ...cambios.find((cambio) => cambio.tipo === actual.tipo) }));
}
