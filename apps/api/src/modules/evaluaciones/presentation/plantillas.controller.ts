import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, UseFilters, UseGuards } from "@nestjs/common";
import { type GuardarPlantillaInput, guardarPlantillaSchema } from "@repo/models";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { ZodValidationPipe } from "../../../common/pipes/zod-validation.pipe";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { ActualizarPlantillaUseCase } from "../application/use-cases/actualizar-plantilla.use-case";
import { ArchivarPlantillaUseCase } from "../application/use-cases/archivar-plantilla.use-case";
import { CrearPlantillaUseCase } from "../application/use-cases/crear-plantilla.use-case";
import { DerivarPlantillaUseCase } from "../application/use-cases/derivar-plantilla.use-case";
import { DescartarPlantillaUseCase } from "../application/use-cases/descartar-plantilla.use-case";
import { ListarPlantillasUseCase } from "../application/use-cases/listar-plantillas.use-case";
import { PublicarPlantillaUseCase } from "../application/use-cases/publicar-plantilla.use-case";
import { VerPlantillaUseCase } from "../application/use-cases/ver-plantilla.use-case";
import { EvaluacionesErrorFilter } from "./evaluaciones-error.filter";

/** The bank of test templates. It has no owner: whoever may act on it acts on every template. */
@UseGuards(JwtAuthGuard, PermissionsGuard)
@UseFilters(EvaluacionesErrorFilter)
@Controller("plantillas")
export class PlantillasController {
  constructor(
    private readonly listarPlantillas: ListarPlantillasUseCase,
    private readonly verPlantilla: VerPlantillaUseCase,
    private readonly crearPlantilla: CrearPlantillaUseCase,
    private readonly actualizarPlantilla: ActualizarPlantillaUseCase,
    private readonly publicarPlantilla: PublicarPlantillaUseCase,
    private readonly derivarPlantilla: DerivarPlantillaUseCase,
    private readonly archivarPlantilla: ArchivarPlantillaUseCase,
    private readonly descartarPlantilla: DescartarPlantillaUseCase,
  ) {}

  @Get()
  @RequiereAccion("plantilla.list")
  listar() {
    return this.listarPlantillas.execute();
  }

  @Get(":id")
  @RequiereAccion("plantilla.view")
  ver(@Param("id", ParseUUIDPipe) id: string) {
    return this.verPlantilla.execute(id);
  }

  @Post()
  @RequiereAccion("plantilla.create")
  crear(@Body(new ZodValidationPipe(guardarPlantillaSchema)) body: GuardarPlantillaInput) {
    return this.crearPlantilla.execute(body);
  }

  @Patch(":id")
  @RequiereAccion("plantilla.update")
  actualizar(@Param("id", ParseUUIDPipe) id: string, @Body(new ZodValidationPipe(guardarPlantillaSchema)) body: GuardarPlantillaInput) {
    return this.actualizarPlantilla.execute(id, body);
  }

  @Post(":id/publicar")
  @HttpCode(HttpStatus.OK)
  @RequiereAccion("plantilla.publish")
  publicar(@Param("id", ParseUUIDPipe) id: string) {
    return this.publicarPlantilla.execute(id);
  }

  @Post(":id/derivar")
  @RequiereAccion("plantilla.derive")
  derivar(@Param("id", ParseUUIDPipe) id: string) {
    return this.derivarPlantilla.execute(id);
  }

  @Post(":id/archivar")
  @HttpCode(HttpStatus.OK)
  @RequiereAccion("plantilla.archive")
  archivar(@Param("id", ParseUUIDPipe) id: string) {
    return this.archivarPlantilla.execute(id);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequiereAccion("plantilla.discard")
  descartar(@Param("id", ParseUUIDPipe) id: string) {
    return this.descartarPlantilla.execute(id);
  }
}
