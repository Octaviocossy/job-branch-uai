import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put, UseFilters, UseGuards } from "@nestjs/common";
import { type CalificarRespuestaInput, calificarRespuestaSchema } from "@repo/models";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { ZodValidationPipe } from "../../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../../../shared/auth/current-user.decorator";
import type { JwtPayload } from "../../../shared/auth/jwt.service";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { CalificarRespuestaUseCase } from "../application/use-cases/calificar-respuesta.use-case";
import { EmitirVeredictoUseCase } from "../application/use-cases/emitir-veredicto.use-case";
import { VerCorreccionUseCase } from "../application/use-cases/ver-correccion.use-case";
import { EvaluacionesErrorFilter } from "./evaluaciones-error.filter";

/** Correcting a delivered test. Only the branch's responsible Recruiter reaches one (invariant 15). */
@UseGuards(JwtAuthGuard, PermissionsGuard)
@UseFilters(EvaluacionesErrorFilter)
@Controller("evaluaciones")
export class CorreccionController {
  constructor(
    private readonly verCorreccion: VerCorreccionUseCase,
    private readonly calificarRespuesta: CalificarRespuestaUseCase,
    private readonly emitirVeredicto: EmitirVeredictoUseCase,
  ) {}

  @Get(":id/correccion")
  @RequiereAccion("evaluacion.viewCorrection")
  ver(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return this.verCorreccion.execute(user.sub, id);
  }

  @Put(":id/correcciones/:respuestaId")
  @RequiereAccion("evaluacion.correct")
  calificar(
    @CurrentUser() user: JwtPayload,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("respuestaId", ParseUUIDPipe) respuestaId: string,
    @Body(new ZodValidationPipe(calificarRespuestaSchema)) body: CalificarRespuestaInput,
  ) {
    return this.calificarRespuesta.execute(user.sub, id, respuestaId, body);
  }

  @Post(":id/veredicto")
  @HttpCode(HttpStatus.OK)
  @RequiereAccion("evaluacion.issueVerdict")
  veredicto(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return this.emitirVeredicto.execute(user.sub, id);
  }
}
