import { Body, Controller, Get, NotFoundException, Patch, UseGuards } from "@nestjs/common";
import { type ActualizarMisDatosInput, actualizarMisDatosSchema, type MisDatos } from "@repo/models";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { ZodValidationPipe } from "../../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../../../shared/auth/current-user.decorator";
import type { JwtPayload } from "../../../shared/auth/jwt.service";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { ActualizarMisDatosUseCase } from "../application/use-cases/actualizar-mis-datos.use-case";
import { VerMisDatosUseCase } from "../application/use-cases/ver-mis-datos.use-case";

/** The caller's own contact details: whose they are comes from the session, never from the request. */
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("personas")
export class PersonasController {
  constructor(
    private readonly verMisDatosUseCase: VerMisDatosUseCase,
    private readonly actualizarMisDatosUseCase: ActualizarMisDatosUseCase,
  ) {}

  @Get("me")
  @RequiereAccion("persona.viewOwn")
  async findOwn(@CurrentUser() user: JwtPayload) {
    return this.exigirDatos(await this.verMisDatosUseCase.execute(user.sub));
  }

  @Patch("me")
  @RequiereAccion("persona.updateOwn")
  async updateOwn(@CurrentUser() user: JwtPayload, @Body(new ZodValidationPipe(actualizarMisDatosSchema)) body: ActualizarMisDatosInput) {
    return this.exigirDatos(await this.actualizarMisDatosUseCase.execute(user.sub, body));
  }

  private exigirDatos(datos: MisDatos | null): MisDatos {
    if (!datos) {
      throw new NotFoundException("Contact details not found");
    }

    return datos;
  }
}
