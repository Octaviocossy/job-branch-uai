import { Catch, HttpStatus } from "@nestjs/common";
import { DomainRuleErrorFilter } from "../../../common/filters/domain-rule-error.filter";
import { EvaluacionesError, PlantillaIncompletaError, PlantillaNoEncontradaError } from "../domain/errors/evaluaciones.errors";

@Catch(EvaluacionesError)
export class EvaluacionesErrorFilter extends DomainRuleErrorFilter<EvaluacionesError> {
  protected statusDe(error: EvaluacionesError): HttpStatus {
    if (error instanceof PlantillaNoEncontradaError) {
      return HttpStatus.NOT_FOUND;
    }

    if (error instanceof PlantillaIncompletaError) {
      return HttpStatus.BAD_REQUEST;
    }

    return HttpStatus.CONFLICT;
  }
}
