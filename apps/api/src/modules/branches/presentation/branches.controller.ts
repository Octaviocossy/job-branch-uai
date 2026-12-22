import { Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Post, Query, StreamableFile, UseFilters, UseGuards } from "@nestjs/common";
import {
  type ArchiveApplicationInput,
  archiveApplicationSchema,
  type CloneApplicationInput,
  type CreateApplicationInput,
  type CreateFeedbackInput,
  type CreateHitoInput,
  cloneApplicationSchema,
  createApplicationSchema,
  createFeedbackSchema,
  createHitoSchema,
} from "@repo/models";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { ZodValidationPipe } from "../../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../../../shared/auth/current-user.decorator";
import type { JwtPayload } from "../../../shared/auth/jwt.service";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { AddFeedbackUseCase } from "../application/use-cases/add-feedback.use-case";
import { AddHitoUseCase } from "../application/use-cases/add-hito.use-case";
import { ArchiveBranchUseCase } from "../application/use-cases/archive-branch.use-case";
import { CloneBranchUseCase } from "../application/use-cases/clone-branch.use-case";
import { CreateBranchUseCase } from "../application/use-cases/create-branch.use-case";
import { GetBranchUseCase } from "../application/use-cases/get-branch.use-case";
import { GetBranchCvUseCase } from "../application/use-cases/get-branch-cv.use-case";
import { GetFeedbackUseCase } from "../application/use-cases/get-feedback.use-case";
import { ListBranchesUseCase } from "../application/use-cases/list-branches.use-case";
import { PostulacionErrorFilter } from "./postulacion-error.filter";

function parseArchived(value?: string): boolean | undefined {
  if (value === undefined) {
    return undefined;
  }

  return value === "true";
}

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("branches")
export class BranchesController {
  constructor(
    private readonly listBranchesUseCase: ListBranchesUseCase,
    private readonly getBranchUseCase: GetBranchUseCase,
    private readonly createBranchUseCase: CreateBranchUseCase,
    private readonly cloneBranchUseCase: CloneBranchUseCase,
    private readonly archiveBranchUseCase: ArchiveBranchUseCase,
    private readonly addHitoUseCase: AddHitoUseCase,
    private readonly addFeedbackUseCase: AddFeedbackUseCase,
    private readonly getFeedbackUseCase: GetFeedbackUseCase,
    private readonly getBranchCvUseCase: GetBranchCvUseCase,
  ) {}

  @Get()
  @RequiereAccion("branch.list")
  findAll(@CurrentUser() user: JwtPayload, @Query("archived") archived?: string) {
    return this.listBranchesUseCase.execute(user.sub, parseArchived(archived));
  }

  @Get(":id")
  @RequiereAccion("branch.view")
  async findOne(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    const branch = await this.getBranchUseCase.execute(id, user.sub);

    if (!branch) {
      throw new NotFoundException(`Branch ${id} not found`);
    }

    return branch;
  }

  @Get(":id/cv")
  @RequiereAccion("branch.viewCv")
  async findCv(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string): Promise<StreamableFile> {
    const file = await this.getBranchCvUseCase.execute(id, user.sub);

    if (!file) {
      throw new NotFoundException(`CV of branch ${id} not found`);
    }

    return new StreamableFile(file.contenido, { type: file.tipo, disposition: "attachment" });
  }

  @Post()
  @UseFilters(PostulacionErrorFilter)
  @RequiereAccion("branch.create")
  create(@CurrentUser() user: JwtPayload, @Body(new ZodValidationPipe(createApplicationSchema)) body: CreateApplicationInput) {
    return this.createBranchUseCase.execute(user.sub, body);
  }

  @Post(":id/clone")
  @UseFilters(PostulacionErrorFilter)
  @RequiereAccion("branch.clone")
  async clone(@CurrentUser() user: JwtPayload, @Param("id") id: string, @Body(new ZodValidationPipe(cloneApplicationSchema)) body: CloneApplicationInput) {
    const branch = await this.cloneBranchUseCase.execute(id, user.sub, body);

    if (!branch) {
      throw new NotFoundException(`Branch ${id} not found`);
    }

    return branch;
  }

  @Post(":id/archive")
  @UseFilters(PostulacionErrorFilter)
  @RequiereAccion("branch.archive")
  async archive(@CurrentUser() user: JwtPayload, @Param("id") id: string, @Body(new ZodValidationPipe(archiveApplicationSchema)) body: ArchiveApplicationInput) {
    const branch = await this.archiveBranchUseCase.execute(id, user.sub, body);

    if (!branch) {
      throw new NotFoundException(`Branch ${id} not found`);
    }

    return branch;
  }

  @Post(":id/hitos")
  @UseFilters(PostulacionErrorFilter)
  @RequiereAccion("branch.addHito")
  async addHito(@CurrentUser() user: JwtPayload, @Param("id") id: string, @Body(new ZodValidationPipe(createHitoSchema)) body: CreateHitoInput) {
    const branch = await this.addHitoUseCase.execute(id, user.sub, body);

    if (!branch) {
      throw new NotFoundException(`Branch ${id} not found`);
    }

    return branch;
  }

  @Get(":id/hitos/:hitoId/feedback")
  @RequiereAccion("branch.viewFeedback")
  async findFeedback(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string, @Param("hitoId", ParseUUIDPipe) hitoId: string) {
    const feedback = await this.getFeedbackUseCase.execute(id, hitoId, user.sub);

    if (!feedback) {
      throw new NotFoundException(`Feedback of hito ${hitoId} not found on branch ${id}`);
    }

    return feedback;
  }

  @Post(":id/hitos/:hitoId/feedback")
  @UseFilters(PostulacionErrorFilter)
  @RequiereAccion("branch.addFeedback")
  async addFeedback(
    @CurrentUser() user: JwtPayload,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("hitoId", ParseUUIDPipe) hitoId: string,
    @Body(new ZodValidationPipe(createFeedbackSchema)) body: CreateFeedbackInput,
  ) {
    const feedback = await this.addFeedbackUseCase.execute(id, hitoId, user.sub, body);

    if (!feedback) {
      throw new NotFoundException(`Hito ${hitoId} not found on branch ${id}`);
    }

    return feedback;
  }
}
