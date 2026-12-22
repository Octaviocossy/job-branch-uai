import { BadRequestException, Body, Controller, Get, HttpCode, HttpStatus, Post, Put, UseGuards } from "@nestjs/common";
import { type GuardarPreferenciasInput, guardarPreferenciasSchema } from "@repo/models";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { ZodValidationPipe } from "../../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../../../shared/auth/current-user.decorator";
import type { JwtPayload } from "../../../shared/auth/jwt.service";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { GuardarPreferenciasUseCase } from "../application/use-cases/guardar-preferencias.use-case";
import { RestablecerPreferenciasUseCase } from "../application/use-cases/restablecer-preferencias.use-case";
import { VerPreferenciasUseCase } from "../application/use-cases/ver-preferencias.use-case";
import { PreferenciaInvalidaError } from "../domain/preferencias";

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("preferencias-notificacion")
export class PreferenciasController {
  constructor(
    private readonly verPreferencias: VerPreferenciasUseCase,
    private readonly guardarPreferencias: GuardarPreferenciasUseCase,
    private readonly restablecerPreferencias: RestablecerPreferenciasUseCase,
  ) {}

  @Get()
  @RequiereAccion("preferencia.view")
  ver(@CurrentUser() user: JwtPayload) {
    return this.verPreferencias.execute(user.sub, user.role);
  }

  @Put()
  @RequiereAccion("preferencia.update")
  async guardar(@CurrentUser() user: JwtPayload, @Body(new ZodValidationPipe(guardarPreferenciasSchema)) body: GuardarPreferenciasInput) {
    try {
      return await this.guardarPreferencias.execute(user.sub, user.role, body);
    } catch (error) {
      if (error instanceof PreferenciaInvalidaError) {
        throw new BadRequestException(error.message);
      }

      throw error;
    }
  }

  @Post("restablecer")
  @HttpCode(HttpStatus.OK)
  @RequiereAccion("preferencia.reset")
  restablecer(@CurrentUser() user: JwtPayload) {
    return this.restablecerPreferencias.execute(user.sub, user.role);
  }
}
