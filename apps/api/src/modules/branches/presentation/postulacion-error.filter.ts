import { type ArgumentsHost, Catch, type ExceptionFilter, HttpStatus } from "@nestjs/common";
import type { Response } from "express";
import { CvNoDisponibleError, DestinoDeClonInvalidoError, PostulacionError, RecruiterInvalidoError, VacanteInexistenteError } from "../domain/errors/postulacion.errors";

function statusDe(error: PostulacionError): HttpStatus {
  if (error instanceof VacanteInexistenteError) {
    return HttpStatus.NOT_FOUND;
  }

  const esPedidoInvalido = error instanceof CvNoDisponibleError || error instanceof DestinoDeClonInvalidoError || error instanceof RecruiterInvalidoError;

  return esPedidoInvalido ? HttpStatus.BAD_REQUEST : HttpStatus.CONFLICT;
}

@Catch(PostulacionError)
export class PostulacionErrorFilter implements ExceptionFilter<PostulacionError> {
  catch(error: PostulacionError, host: ArgumentsHost): void {
    const statusCode = statusDe(error);

    host
      .switchToHttp()
      .getResponse<Response>()
      .status(statusCode)
      .json({ statusCode, message: error.message, codigo: error.codigo, ...error.detalle });
  }
}
