import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, UseFilters, UseGuards } from "@nestjs/common";
import { type AsignarEvaluacionInput, asignarEvaluacionSchema, type EvaluacionesQuery, evaluacionesQuerySchema } from "@repo/models";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { ZodValidationPipe } from "../../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../../../shared/auth/current-user.decorator";
import type { JwtPayload } from "../../../shared/auth/jwt.service";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { AsignarEvaluacionUseCase } from "../application/use-cases/asignar-evaluacion.use-case";
import { ListarEvaluacionesUseCase } from "../application/use-cases/listar-evaluaciones.use-case";
import { ListarPlantillasCompatiblesUseCase } from "../application/use-cases/listar-plantillas-compatibles.use-case";
import { VerEvaluacionUseCase } from "../application/use-cases/ver-evaluacion.use-case";
import { VerResultadoUseCase } from "../application/use-cases/ver-resultado.use-case";
import { EvaluacionesErrorFilter } from "./evaluaciones-error.filter";

/** The evaluations assigned to branches. Which ones a caller reaches is the use cases' to decide (invariant 15). */
@UseGuards(JwtAuthGuard, PermissionsGuard)
@UseFilters(EvaluacionesErrorFilter)
@Controller("evaluaciones")
export class EvaluacionesController {
  constructor(
    private readonly listarEvaluaciones: ListarEvaluacionesUseCase,
    private readonly listarPlantillas: ListarPlantillasCompatiblesUseCase,
    private readonly verEvaluacion: VerEvaluacionUseCase,
    private readonly asignarEvaluacion: AsignarEvaluacionUseCase,
    private readonly verResultado: VerResultadoUseCase,
  ) {}

  @Get()
  @RequiereAccion("evaluacion.list")
  listar(@CurrentUser() user: JwtPayload, @Query(new ZodValidationPipe(evaluacionesQuerySchema)) query: EvaluacionesQuery) {
    return this.listarEvaluaciones.execute(user.sub, query.ramaId);
  }

  // Declared before `:id`, which would otherwise take "plantillas" for an id.
  @Get("plantillas")
  @RequiereAccion("evaluacion.listPlantillas")
  plantillas(@CurrentUser() user: JwtPayload, @Query("ramaId", ParseUUIDPipe) ramaId: string) {
    return this.listarPlantillas.execute(user.sub, ramaId);
  }

  @Get(":id")
  @RequiereAccion("evaluacion.view")
  ver(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return this.verEvaluacion.execute(user.sub, id);
  }

  @Get(":id/resultado")
  @RequiereAccion("evaluacion.viewResult")
  resultado(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return this.verResultado.execute(user.sub, id);
  }

  @Post()
  @RequiereAccion("evaluacion.assign")
  asignar(@CurrentUser() user: JwtPayload, @Body(new ZodValidationPipe(asignarEvaluacionSchema)) body: AsignarEvaluacionInput) {
    return this.asignarEvaluacion.execute(user.sub, body);
  }
}
