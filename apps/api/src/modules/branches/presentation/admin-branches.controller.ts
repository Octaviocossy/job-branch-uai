import { Body, Controller, Get, NotFoundException, Param, Post, UseFilters, UseGuards } from "@nestjs/common";
import { type ReassignBranchInput, reassignBranchSchema } from "@repo/models";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { ZodValidationPipe } from "../../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../../../shared/auth/current-user.decorator";
import type { JwtPayload } from "../../../shared/auth/jwt.service";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { ListarTodasLasRamasUseCase } from "../application/use-cases/listar-todas-las-ramas.use-case";
import { ReactivarRamaUseCase } from "../application/use-cases/reactivar-rama.use-case";
import { ReasignarRamaUseCase } from "../application/use-cases/reasignar-rama.use-case";
import { PostulacionErrorFilter } from "./postulacion-error.filter";

/** The Administrador's view of every branch. It exposes no note, text or timeline of one. */
@UseGuards(JwtAuthGuard, PermissionsGuard)
@UseFilters(PostulacionErrorFilter)
@Controller("admin/branches")
export class AdminBranchesController {
  constructor(
    private readonly listarTodasLasRamasUseCase: ListarTodasLasRamasUseCase,
    private readonly reasignarRamaUseCase: ReasignarRamaUseCase,
    private readonly reactivarRamaUseCase: ReactivarRamaUseCase,
  ) {}

  @Get()
  @RequiereAccion("branch.listAll")
  findAll() {
    return this.listarTodasLasRamasUseCase.execute();
  }

  @Post(":id/reassign")
  @RequiereAccion("branch.reassign")
  async reassign(@CurrentUser() user: JwtPayload, @Param("id") id: string, @Body(new ZodValidationPipe(reassignBranchSchema)) body: ReassignBranchInput) {
    const branch = await this.reasignarRamaUseCase.execute(id, user.sub, body);

    if (!branch) {
      throw new NotFoundException(`Branch ${id} not found`);
    }

    return branch;
  }

  @Post(":id/reactivate")
  @RequiereAccion("branch.reactivate")
  async reactivate(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    const branch = await this.reactivarRamaUseCase.execute(id, user.sub);

    if (!branch) {
      throw new NotFoundException(`Branch ${id} not found`);
    }

    return branch;
  }
}
