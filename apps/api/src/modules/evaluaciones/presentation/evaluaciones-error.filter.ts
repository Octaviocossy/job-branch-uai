import { Catch, HttpStatus } from "@nestjs/common";
import { DomainRuleErrorFilter } from "../../../common/filters/domain-rule-error.filter";
import {
  EvaluacionesError,
  EvaluacionNoEncontradaError,
  FechaLimiteInvalidaError,
  PlantillaIncompletaError,
  PlantillaNoEncontradaError,
  PuntajeFueraDeRangoError,
  RamaNoEncontradaError,
  RespuestaInvalidaError,
  RespuestaNoCorregibleError,
} from "../domain/errors/evaluaciones.errors";

const NO_ENCONTRADOS = [PlantillaNoEncontradaError, RamaNoEncontradaError, EvaluacionNoEncontradaError, RespuestaNoCorregibleError];
const DATOS_INVALIDOS = [PlantillaIncompletaError, FechaLimiteInvalidaError, RespuestaInvalidaError, PuntajeFueraDeRangoError];

@Catch(EvaluacionesError)
export class EvaluacionesErrorFilter extends DomainRuleErrorFilter<EvaluacionesError> {
  protected statusDe(error: EvaluacionesError): HttpStatus {
    if (NO_ENCONTRADOS.some((tipo) => error instanceof tipo)) {
      return HttpStatus.NOT_FOUND;
    }

    if (DATOS_INVALIDOS.some((tipo) => error instanceof tipo)) {
      return HttpStatus.BAD_REQUEST;
    }

    return HttpStatus.CONFLICT;
  }
}
