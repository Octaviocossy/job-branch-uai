import { type ArgumentsHost, Catch, type ExceptionFilter, HttpStatus } from "@nestjs/common";
import type { Response } from "express";
import {
  FechaVencimientoInvalidaError,
  PublicacionesError,
  SuscripcionNoEncontradaError,
  VacanteIncompletaError,
  VacanteNoEncontradaError,
} from "../domain/errors/publicaciones.errors";

function statusDe(error: PublicacionesError): HttpStatus {
  if (error instanceof VacanteNoEncontradaError || error instanceof SuscripcionNoEncontradaError) {
    return HttpStatus.NOT_FOUND;
  }

  if (error instanceof VacanteIncompletaError || error instanceof FechaVencimientoInvalidaError) {
    return HttpStatus.BAD_REQUEST;
  }

  return HttpStatus.CONFLICT;
}

/** Turns a broken rule into a response whose `codigo` tells the client which one it was. */
@Catch(PublicacionesError)
export class PublicacionesErrorFilter implements ExceptionFilter<PublicacionesError> {
  catch(error: PublicacionesError, host: ArgumentsHost): void {
    const statusCode = statusDe(error);

    host
      .switchToHttp()
      .getResponse<Response>()
      .status(statusCode)
      .json({ statusCode, message: error.message, codigo: error.codigo, ...error.detalle });
  }
}
