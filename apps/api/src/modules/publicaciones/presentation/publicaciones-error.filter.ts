import { Catch, HttpStatus } from "@nestjs/common";
import { DomainRuleErrorFilter } from "../../../common/filters/domain-rule-error.filter";
import {
  FechaVencimientoInvalidaError,
  PublicacionesError,
  SuscripcionNoEncontradaError,
  VacanteIncompletaError,
  VacanteNoEncontradaError,
} from "../domain/errors/publicaciones.errors";

@Catch(PublicacionesError)
export class PublicacionesErrorFilter extends DomainRuleErrorFilter<PublicacionesError> {
  protected statusDe(error: PublicacionesError): HttpStatus {
    if (error instanceof VacanteNoEncontradaError || error instanceof SuscripcionNoEncontradaError) {
      return HttpStatus.NOT_FOUND;
    }

    if (error instanceof VacanteIncompletaError || error instanceof FechaVencimientoInvalidaError) {
      return HttpStatus.BAD_REQUEST;
    }

    return HttpStatus.CONFLICT;
  }
}
