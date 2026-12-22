/** A domain rule was broken; `codigo` lets a client tell the cases apart. No framework here: a domain layer extends it. */
export abstract class DomainRuleError extends Error {
  abstract readonly codigo: string;
  /** Extra data the client needs to offer a way out. */
  readonly detalle: Record<string, unknown> = {};

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}
