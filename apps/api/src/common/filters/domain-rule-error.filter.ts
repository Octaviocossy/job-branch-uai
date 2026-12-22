import type { ArgumentsHost, ExceptionFilter, HttpStatus } from "@nestjs/common";
import type { Response } from "express";
import type { DomainRuleError } from "../errors/domain-rule.error";

/**
 * Turns a broken rule into a response whose `codigo` tells the client which one it was. A subclass names the errors it
 * catches with `@Catch` and picks their status.
 */
export abstract class DomainRuleErrorFilter<E extends DomainRuleError> implements ExceptionFilter<E> {
  protected abstract statusDe(error: E): HttpStatus;

  catch(error: E, host: ArgumentsHost): void {
    const statusCode = this.statusDe(error);

    host
      .switchToHttp()
      .getResponse<Response>()
      .status(statusCode)
      .json({ statusCode, message: error.message, codigo: error.codigo, ...error.detalle });
  }
}
