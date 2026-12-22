import { Controller, Get, HttpCode, HttpStatus, NotFoundException, Param, ParseUUIDPipe, Post, Query, UseGuards } from "@nestjs/common";
import { type ListarNotificacionesQuery, listarNotificacionesQuerySchema } from "@repo/models";
import { ContextoActual } from "../../../common/decorators/contexto-actual.decorator";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { ZodValidationPipe } from "../../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../../../shared/auth/current-user.decorator";
import type { JwtPayload } from "../../../shared/auth/jwt.service";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import type { ContextoSeguridad } from "../../security/domain/contexto-seguridad";
import { AbrirNotificacionUseCase } from "../application/use-cases/abrir-notificacion.use-case";
import { ArchivarNotificacionUseCase } from "../application/use-cases/archivar-notificacion.use-case";
import { ContarNoLeidasUseCase } from "../application/use-cases/contar-no-leidas.use-case";
import { ListarNotificacionesUseCase } from "../application/use-cases/listar-notificaciones.use-case";
import { MarcarNoLeidaUseCase } from "../application/use-cases/marcar-no-leida.use-case";
import { MarcarTodasLeidasUseCase } from "../application/use-cases/marcar-todas-leidas.use-case";

function exigir<T>(resultado: T | null): T {
  if (resultado === null) {
    throw new NotFoundException("La notificación no existe");
  }

  return resultado;
}

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("notificaciones")
export class NotificacionesController {
  constructor(
    private readonly listarNotificaciones: ListarNotificacionesUseCase,
    private readonly contarNoLeidas: ContarNoLeidasUseCase,
    private readonly abrirNotificacion: AbrirNotificacionUseCase,
    private readonly marcarNoLeida: MarcarNoLeidaUseCase,
    private readonly marcarTodasLeidas: MarcarTodasLeidasUseCase,
    private readonly archivarNotificacion: ArchivarNotificacionUseCase,
  ) {}

  @Get()
  @RequiereAccion("notificacion.list")
  listar(@CurrentUser() user: JwtPayload, @Query(new ZodValidationPipe(listarNotificacionesQuerySchema)) query: ListarNotificacionesQuery) {
    return this.listarNotificaciones.execute(user.sub, query);
  }

  @Get("no-leidas")
  @RequiereAccion("notificacion.countUnread")
  noLeidas(@CurrentUser() user: JwtPayload) {
    return this.contarNoLeidas.execute(user.sub);
  }

  @Post("leer-todas")
  @HttpCode(HttpStatus.OK)
  @RequiereAccion("notificacion.markAllRead")
  leerTodas(@CurrentUser() user: JwtPayload) {
    return this.marcarTodasLeidas.execute(user.sub);
  }

  @Post(":id/abrir")
  @HttpCode(HttpStatus.OK)
  @RequiereAccion("notificacion.open")
  async abrir(@CurrentUser() user: JwtPayload, @ContextoActual() contexto: ContextoSeguridad, @Param("id", ParseUUIDPipe) id: string) {
    return exigir(await this.abrirNotificacion.execute(id, user.sub, contexto));
  }

  @Post(":id/no-leida")
  @HttpCode(HttpStatus.OK)
  @RequiereAccion("notificacion.markUnread")
  async noLeida(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return exigir(await this.marcarNoLeida.execute(id, user.sub));
  }

  @Post(":id/archivar")
  @HttpCode(HttpStatus.OK)
  @RequiereAccion("notificacion.archive")
  async archivar(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return exigir(await this.archivarNotificacion.execute(id, user.sub));
  }
}
