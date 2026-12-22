import { Controller, Get, UseGuards } from "@nestjs/common";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { ListarPostulantesUseCase } from "../application/use-cases/listar-postulantes.use-case";

/** What a Recruiter reads of the Postulantes they can add to a vacancy. */
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("postulantes")
export class PostulantesController {
  constructor(private readonly listarPostulantesUseCase: ListarPostulantesUseCase) {}

  @Get()
  @RequiereAccion("postulante.list")
  findAll() {
    return this.listarPostulantesUseCase.execute();
  }
}
