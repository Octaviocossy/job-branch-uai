import { Body, Controller, Param, ParseUUIDPipe, Post, UseFilters, UseGuards } from "@nestjs/common";
import { type AgregarCandidatoInput, agregarCandidatoSchema, type PostularseInput, postularseSchema } from "@repo/models";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { ZodValidationPipe } from "../../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../../../shared/auth/current-user.decorator";
import type { JwtPayload } from "../../../shared/auth/jwt.service";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { AgregarCandidatoUseCase } from "../application/use-cases/agregar-candidato.use-case";
import { PostularseUseCase } from "../application/use-cases/postularse.use-case";
import { PostulacionErrorFilter } from "./postulacion-error.filter";

/** Under `/vacantes`, but owned by this module: what it creates is an Application. */
@UseGuards(JwtAuthGuard, PermissionsGuard)
@UseFilters(PostulacionErrorFilter)
@Controller("vacantes")
export class PostulacionesController {
  constructor(
    private readonly postularseUseCase: PostularseUseCase,
    private readonly agregarCandidatoUseCase: AgregarCandidatoUseCase,
  ) {}

  @Post(":id/postulaciones")
  @RequiereAccion("vacante.apply")
  postularse(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(postularseSchema)) body: PostularseInput) {
    return this.postularseUseCase.execute(id, user.sub, body);
  }

  @Post(":id/candidatos")
  @RequiereAccion("vacante.addCandidate")
  agregarCandidato(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(agregarCandidatoSchema)) body: AgregarCandidatoInput) {
    return this.agregarCandidatoUseCase.execute(id, user.sub, body);
  }
}
