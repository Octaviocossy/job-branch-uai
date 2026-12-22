import { Controller, Get, NotFoundException, Param, Post, UseGuards } from "@nestjs/common";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { CurrentUser } from "../../../shared/auth/current-user.decorator";
import type { JwtPayload } from "../../../shared/auth/jwt.service";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { ListFollowupsUseCase } from "../application/use-cases/list-followups.use-case";
import { MarkFollowupDoneUseCase } from "../application/use-cases/mark-followup-done.use-case";

@Controller("followup")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class FollowupController {
  constructor(
    private readonly listFollowupsUseCase: ListFollowupsUseCase,
    private readonly markFollowupDoneUseCase: MarkFollowupDoneUseCase,
  ) {}

  @Get()
  @RequiereAccion("followup.list")
  list(@CurrentUser() user: JwtPayload) {
    return this.listFollowupsUseCase.execute(user.sub);
  }

  @Post(":ramaId/done")
  @RequiereAccion("followup.resolve")
  async markDone(@CurrentUser() user: JwtPayload, @Param("ramaId") ramaId: string) {
    const resolved = await this.markFollowupDoneUseCase.execute(user.sub, ramaId);

    if (!resolved) {
      throw new NotFoundException(`Branch ${ramaId} not found`);
    }

    return resolved;
  }
}
