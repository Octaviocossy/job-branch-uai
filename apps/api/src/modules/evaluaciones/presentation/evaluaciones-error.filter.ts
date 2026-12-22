import { type ArgumentsHost, Catch, type ExceptionFilter, HttpStatus } from "@nestjs/common";
import type { Response } from "express";
import { EvaluacionesError, PlantillaIncompletaError, PlantillaNoEncontradaError } from "../domain/errors/evaluaciones.errors";

function statusDe(error: EvaluacionesError): HttpStatus {
  if (error instanceof PlantillaNoEncontradaError) {
    return HttpStatus.NOT_FOUND;
  }

  if (error instanceof PlantillaIncompletaError) {
    return HttpStatus.BAD_REQUEST;
  }

  return HttpStatus.CONFLICT;
}

/** Turns a broken rule into a response whose `codigo` tells the client which one it was. */
@Catch(EvaluacionesError)
export class EvaluacionesErrorFilter implements ExceptionFilter<EvaluacionesError> {
  catch(error: EvaluacionesError, host: ArgumentsHost): void {
    const statusCode = statusDe(error);

    host
      .switchToHttp()
      .getResponse<Response>()
      .status(statusCode)
      .json({ statusCode, message: error.message, codigo: error.codigo, ...error.detalle });
  }
}
