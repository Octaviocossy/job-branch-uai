import { type ArgumentsHost, HttpStatus } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { DomainRuleError } from "../errors/domain-rule.error";
import { DomainRuleErrorFilter } from "./domain-rule-error.filter";

class CupoAgotadoError extends DomainRuleError {
  readonly codigo = "CUPO_AGOTADO";
  override readonly detalle = { maximo: 5 };

  constructor() {
    super("No queda cupo");
  }
}

class CupoFilter extends DomainRuleErrorFilter<CupoAgotadoError> {
  protected statusDe(): HttpStatus {
    return HttpStatus.CONFLICT;
  }
}

describe("DomainRuleErrorFilter", () => {
  it("answers with the subclass's status, the message, the codigo and the rule's data", () => {
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const host = { switchToHttp: () => ({ getResponse: () => response }) } as unknown as ArgumentsHost;

    new CupoFilter().catch(new CupoAgotadoError(), host);

    expect(response.status).toHaveBeenCalledWith(409);
    expect(response.json).toHaveBeenCalledWith({ statusCode: 409, message: "No queda cupo", codigo: "CUPO_AGOTADO", maximo: 5 });
  });

  it("names the error after its class", () => {
    expect(new CupoAgotadoError().name).toBe("CupoAgotadoError");
  });
});
