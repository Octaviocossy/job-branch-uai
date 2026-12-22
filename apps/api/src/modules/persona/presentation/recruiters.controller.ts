import { Controller, Get, UseGuards } from "@nestjs/common";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { ListarRecruitersUseCase } from "../application/use-cases/listar-recruiters.use-case";

/** What an Administrador reads of the Recruiters they can assign a branch to. */
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("recruiters")
export class RecruitersController {
  constructor(private readonly listarRecruitersUseCase: ListarRecruitersUseCase) {}

  @Get()
  @RequiereAccion("recruiter.list")
  findAll() {
    return this.listarRecruitersUseCase.execute();
  }
}
