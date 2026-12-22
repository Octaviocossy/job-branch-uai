import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put, UseFilters, UseGuards } from "@nestjs/common";
import { type RegistrarRespuestaInput, registrarRespuestaSchema } from "@repo/models";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { ZodValidationPipe } from "../../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../../../shared/auth/current-user.decorator";
import type { JwtPayload } from "../../../shared/auth/jwt.service";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { EntregarEvaluacionUseCase } from "../application/use-cases/entregar-evaluacion.use-case";
import { IniciarEvaluacionUseCase } from "../application/use-cases/iniciar-evaluacion.use-case";
import { RegistrarRespuestaUseCase } from "../application/use-cases/registrar-respuesta.use-case";
import { VerIntentoUseCase } from "../application/use-cases/ver-intento.use-case";
import { EvaluacionesErrorFilter } from "./evaluaciones-error.filter";

/** Taking an assigned test. Only the branch's Postulante reaches one (invariant 15). */
@UseGuards(JwtAuthGuard, PermissionsGuard)
@UseFilters(EvaluacionesErrorFilter)
@Controller("evaluaciones")
export class RendicionController {
  constructor(
    private readonly iniciarEvaluacion: IniciarEvaluacionUseCase,
    private readonly verIntento: VerIntentoUseCase,
    private readonly registrarRespuesta: RegistrarRespuestaUseCase,
    private readonly entregarEvaluacion: EntregarEvaluacionUseCase,
  ) {}

  @Post(":id/iniciar")
  @HttpCode(HttpStatus.OK)
  @RequiereAccion("evaluacion.start")
  iniciar(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return this.iniciarEvaluacion.execute(user.sub, id);
  }

  @Get(":id/intento")
  @RequiereAccion("evaluacion.viewAttempt")
  intento(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return this.verIntento.execute(user.sub, id);
  }

  @Put(":id/respuestas/:preguntaId")
  @RequiereAccion("evaluacion.answer")
  responder(
    @CurrentUser() user: JwtPayload,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("preguntaId", ParseUUIDPipe) preguntaId: string,
    @Body(new ZodValidationPipe(registrarRespuestaSchema)) body: RegistrarRespuestaInput,
  ) {
    return this.registrarRespuesta.execute(user.sub, id, preguntaId, body.contenido);
  }

  @Post(":id/entregar")
  @HttpCode(HttpStatus.OK)
  @RequiereAccion("evaluacion.submit")
  entregar(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return this.entregarEvaluacion.execute(user.sub, id);
  }
}
