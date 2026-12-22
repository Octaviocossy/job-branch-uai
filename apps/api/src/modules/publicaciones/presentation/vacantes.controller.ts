import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query, UseFilters, UseGuards } from "@nestjs/common";
import {
  type CerrarVacanteInput,
  type CriteriosBusqueda,
  cerrarVacanteSchema,
  criteriosQuerySchema,
  type GuardarVacanteInput,
  guardarVacanteSchema,
  type RenovarVacanteInput,
  renovarVacanteSchema,
} from "@repo/models";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { ZodValidationPipe } from "../../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../../../shared/auth/current-user.decorator";
import type { JwtPayload } from "../../../shared/auth/jwt.service";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { ActualizarVacanteUseCase } from "../application/use-cases/actualizar-vacante.use-case";
import { CerrarVacanteUseCase } from "../application/use-cases/cerrar-vacante.use-case";
import { ConsultarAlcanceUseCase } from "../application/use-cases/consultar-alcance.use-case";
import { CrearVacanteUseCase } from "../application/use-cases/crear-vacante.use-case";
import { DescartarVacanteUseCase } from "../application/use-cases/descartar-vacante.use-case";
import { ListarMisPublicacionesUseCase } from "../application/use-cases/listar-mis-publicaciones.use-case";
import { ListarVacantesUseCase } from "../application/use-cases/listar-vacantes.use-case";
import { PausarVacanteUseCase } from "../application/use-cases/pausar-vacante.use-case";
import { ReanudarVacanteUseCase } from "../application/use-cases/reanudar-vacante.use-case";
import { RenovarVacanteUseCase } from "../application/use-cases/renovar-vacante.use-case";
import { VerVacanteUseCase } from "../application/use-cases/ver-vacante.use-case";
import { PublicacionesErrorFilter } from "./publicaciones-error.filter";

@UseGuards(JwtAuthGuard, PermissionsGuard)
@UseFilters(PublicacionesErrorFilter)
@Controller("vacantes")
export class VacantesController {
  constructor(
    private readonly listarMisPublicaciones: ListarMisPublicacionesUseCase,
    private readonly crearVacante: CrearVacanteUseCase,
    private readonly actualizarVacante: ActualizarVacanteUseCase,
    private readonly pausarVacante: PausarVacanteUseCase,
    private readonly reanudarVacante: ReanudarVacanteUseCase,
    private readonly renovarVacante: RenovarVacanteUseCase,
    private readonly cerrarVacante: CerrarVacanteUseCase,
    private readonly descartarVacante: DescartarVacanteUseCase,
    private readonly consultarAlcance: ConsultarAlcanceUseCase,
    private readonly verVacante: VerVacanteUseCase,
    private readonly listarVacantes: ListarVacantesUseCase,
  ) {}

  @Get()
  @RequiereAccion("vacante.list")
  listar(@CurrentUser() user: JwtPayload, @Query(new ZodValidationPipe(criteriosQuerySchema)) criterios: CriteriosBusqueda) {
    return this.listarVacantes.execute(criterios, user.sub);
  }

  @Get("mias")
  @RequiereAccion("vacante.listOwn")
  listarMias(@CurrentUser() user: JwtPayload) {
    return this.listarMisPublicaciones.execute(user.sub);
  }

  @Get("alcance")
  @RequiereAccion("vacante.reach")
  alcance(@Query(new ZodValidationPipe(criteriosQuerySchema)) criterios: CriteriosBusqueda) {
    return this.consultarAlcance.execute(criterios);
  }

  @Get(":id")
  @RequiereAccion("vacante.view")
  ver(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return this.verVacante.execute(id, user.sub);
  }

  @Post()
  @RequiereAccion("vacante.create")
  crear(@CurrentUser() user: JwtPayload, @Body(new ZodValidationPipe(guardarVacanteSchema)) body: GuardarVacanteInput) {
    return this.crearVacante.execute(user.sub, body);
  }

  @Patch(":id")
  @RequiereAccion("vacante.update")
  actualizar(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(guardarVacanteSchema)) body: GuardarVacanteInput) {
    return this.actualizarVacante.execute(id, user.sub, body);
  }

  @Post(":id/pausar")
  @HttpCode(HttpStatus.OK)
  @RequiereAccion("vacante.pause")
  pausar(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return this.pausarVacante.execute(id, user.sub);
  }

  @Post(":id/reanudar")
  @HttpCode(HttpStatus.OK)
  @RequiereAccion("vacante.resume")
  reanudar(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return this.reanudarVacante.execute(id, user.sub);
  }

  @Post(":id/renovar")
  @HttpCode(HttpStatus.OK)
  @RequiereAccion("vacante.renew")
  renovar(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(renovarVacanteSchema)) body: RenovarVacanteInput) {
    return this.renovarVacante.execute(id, user.sub, body);
  }

  @Post(":id/cerrar")
  @HttpCode(HttpStatus.OK)
  @RequiereAccion("vacante.close")
  cerrar(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(cerrarVacanteSchema)) body: CerrarVacanteInput) {
    return this.cerrarVacante.execute(id, user.sub, body);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequiereAccion("vacante.discard")
  descartar(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return this.descartarVacante.execute(id, user.sub);
  }
}
