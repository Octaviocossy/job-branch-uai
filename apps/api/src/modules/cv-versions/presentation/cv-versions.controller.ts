import { Body, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Patch, Post, StreamableFile, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { type CreateCvVersionRequest, createCvVersionRequestSchema, type UpdateCvVersionInput, updateCvVersionSchema } from "@repo/models";
import { z } from "zod";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { ZodValidationPipe } from "../../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../../../shared/auth/current-user.decorator";
import type { JwtPayload } from "../../../shared/auth/jwt.service";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { ArchiveCvVersionUseCase } from "../application/use-cases/archive-cv-version.use-case";
import { CreateCvVersionUseCase } from "../application/use-cases/create-cv-version.use-case";
import { GetCvFileUseCase } from "../application/use-cases/get-cv-file.use-case";
import { ListCvVersionsUseCase } from "../application/use-cases/list-cv-versions.use-case";
import { SetOutputProfileUseCase } from "../application/use-cases/set-output-profile.use-case";
import { SetSnapshotVacanteUseCase } from "../application/use-cases/set-snapshot-vacante.use-case";
import { UnarchiveCvVersionUseCase } from "../application/use-cases/unarchive-cv-version.use-case";
import { UpdateCvVersionUseCase } from "../application/use-cases/update-cv-version.use-case";
import { UploadCvFileUseCase } from "../application/use-cases/upload-cv-file.use-case";

const setSnapshotVacanteSchema = z.object({ vacanteId: z.uuid() });
type SetSnapshotVacanteBody = z.infer<typeof setSnapshotVacanteSchema>;

@Controller("cv-versions")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CvVersionsController {
  constructor(
    private readonly listCvVersionsUseCase: ListCvVersionsUseCase,
    private readonly createCvVersionUseCase: CreateCvVersionUseCase,
    private readonly uploadCvFileUseCase: UploadCvFileUseCase,
    private readonly setOutputProfileUseCase: SetOutputProfileUseCase,
    private readonly setSnapshotVacanteUseCase: SetSnapshotVacanteUseCase,
    private readonly archiveCvVersionUseCase: ArchiveCvVersionUseCase,
    private readonly updateCvVersionUseCase: UpdateCvVersionUseCase,
    private readonly unarchiveCvVersionUseCase: UnarchiveCvVersionUseCase,
    private readonly getCvFileUseCase: GetCvFileUseCase,
  ) {}

  @Get()
  @RequiereAccion("cv.list")
  findAll(@CurrentUser() user: JwtPayload) {
    return this.listCvVersionsUseCase.execute(user.sub);
  }

  @Post()
  @RequiereAccion("cv.create")
  create(@CurrentUser() user: JwtPayload, @Body(new ZodValidationPipe(createCvVersionRequestSchema)) body: CreateCvVersionRequest) {
    return this.createCvVersionUseCase.execute(user.sub, body);
  }

  @Post(":id/file")
  @RequiereAccion("cv.upload")
  @UseInterceptors(FileInterceptor("file"))
  uploadFile(@CurrentUser() user: JwtPayload, @Param("id") id: string, @UploadedFile() file?: Express.Multer.File) {
    return this.uploadCvFileUseCase.execute(
      user.sub,
      id,
      // Multer reads the name of a multipart file as latin1, while browsers send it in UTF-8.
      file && { nombre: Buffer.from(file.originalname, "latin1").toString("utf8"), buffer: file.buffer, mimetype: file.mimetype, size: file.size },
    );
  }

  @Post(":id/output")
  @RequiereAccion("cv.setOutput")
  setOutput(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    return this.setOutputProfileUseCase.execute(user.sub, id);
  }

  @Patch(":id/snapshot-vacante")
  @RequiereAccion("cv.setSnapshotVacante")
  setSnapshotVacante(@CurrentUser() user: JwtPayload, @Param("id") id: string, @Body(new ZodValidationPipe(setSnapshotVacanteSchema)) body: SetSnapshotVacanteBody) {
    return this.setSnapshotVacanteUseCase.execute(id, user.sub, body.vacanteId);
  }

  @Post(":id/archive")
  @RequiereAccion("cv.archive")
  archive(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    return this.archiveCvVersionUseCase.execute(user.sub, id);
  }

  @Patch(":id")
  @RequiereAccion("cv.update")
  update(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(updateCvVersionSchema)) body: UpdateCvVersionInput) {
    return this.updateCvVersionUseCase.execute(user.sub, id, body);
  }

  @Post(":id/unarchive")
  @RequiereAccion("cv.unarchive")
  unarchive(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return this.unarchiveCvVersionUseCase.execute(user.sub, id);
  }

  @Get(":id/file")
  @RequiereAccion("cv.viewFile")
  async getFile(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string): Promise<StreamableFile> {
    const file = await this.getCvFileUseCase.execute(user.sub, id);

    if (!file) {
      throw new NotFoundException(`CV version ${id} has no file`);
    }

    return new StreamableFile(file.contenido, { type: file.tipo, disposition: "attachment" });
  }
}
