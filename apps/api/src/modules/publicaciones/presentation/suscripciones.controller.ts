import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query, UseFilters, UseGuards } from "@nestjs/common";
import { type CriteriosBusqueda, criteriosQuerySchema, type GuardarSuscripcionInput, guardarSuscripcionSchema } from "@repo/models";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { ZodValidationPipe } from "../../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../../../shared/auth/current-user.decorator";
import type { JwtPayload } from "../../../shared/auth/jwt.service";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { ActivarSuscripcionUseCase } from "../application/use-cases/activar-suscripcion.use-case";
import { ActualizarSuscripcionUseCase } from "../application/use-cases/actualizar-suscripcion.use-case";
import { CrearSuscripcionUseCase } from "../application/use-cases/crear-suscripcion.use-case";
import { EliminarSuscripcionUseCase } from "../application/use-cases/eliminar-suscripcion.use-case";
import { ListarSuscripcionesUseCase } from "../application/use-cases/listar-suscripciones.use-case";
import { PausarSuscripcionUseCase } from "../application/use-cases/pausar-suscripcion.use-case";
import { PrevisualizarCoincidenciasUseCase } from "../application/use-cases/previsualizar-coincidencias.use-case";
import { PublicacionesErrorFilter } from "./publicaciones-error.filter";

@UseGuards(JwtAuthGuard, PermissionsGuard)
@UseFilters(PublicacionesErrorFilter)
@Controller("suscripciones")
export class SuscripcionesController {
  constructor(
    private readonly listarSuscripciones: ListarSuscripcionesUseCase,
    private readonly crearSuscripcion: CrearSuscripcionUseCase,
    private readonly actualizarSuscripcion: ActualizarSuscripcionUseCase,
    private readonly pausarSuscripcion: PausarSuscripcionUseCase,
    private readonly activarSuscripcion: ActivarSuscripcionUseCase,
    private readonly eliminarSuscripcion: EliminarSuscripcionUseCase,
    private readonly previsualizarCoincidencias: PrevisualizarCoincidenciasUseCase,
  ) {}

  @Get()
  @RequiereAccion("suscripcion.list")
  listar(@CurrentUser() user: JwtPayload) {
    return this.listarSuscripciones.execute(user.sub);
  }

  @Get("coincidencias")
  @RequiereAccion("suscripcion.preview")
  coincidencias(@Query(new ZodValidationPipe(criteriosQuerySchema)) criterios: CriteriosBusqueda) {
    return this.previsualizarCoincidencias.execute(criterios);
  }

  @Post()
  @RequiereAccion("suscripcion.create")
  crear(@CurrentUser() user: JwtPayload, @Body(new ZodValidationPipe(guardarSuscripcionSchema)) body: GuardarSuscripcionInput) {
    return this.crearSuscripcion.execute(user.sub, body);
  }

  @Patch(":id")
  @RequiereAccion("suscripcion.update")
  actualizar(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(guardarSuscripcionSchema)) body: GuardarSuscripcionInput) {
    return this.actualizarSuscripcion.execute(id, user.sub, body);
  }

  @Post(":id/pausar")
  @HttpCode(HttpStatus.OK)
  @RequiereAccion("suscripcion.pause")
  pausar(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return this.pausarSuscripcion.execute(id, user.sub);
  }

  @Post(":id/activar")
  @HttpCode(HttpStatus.OK)
  @RequiereAccion("suscripcion.activate")
  activar(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return this.activarSuscripcion.execute(id, user.sub);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequiereAccion("suscripcion.delete")
  eliminar(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return this.eliminarSuscripcion.execute(id, user.sub);
  }
}
