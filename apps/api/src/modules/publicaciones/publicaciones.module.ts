import { Module } from "@nestjs/common";
import { ExpirarVacantesJob } from "./application/jobs/expirar-vacantes.job";
import { ActivarSuscripcionUseCase } from "./application/use-cases/activar-suscripcion.use-case";
import { ActualizarSuscripcionUseCase } from "./application/use-cases/actualizar-suscripcion.use-case";
import { ActualizarVacanteUseCase } from "./application/use-cases/actualizar-vacante.use-case";
import { CerrarVacanteUseCase } from "./application/use-cases/cerrar-vacante.use-case";
import { ConsultarAlcanceUseCase } from "./application/use-cases/consultar-alcance.use-case";
import { CrearSuscripcionUseCase } from "./application/use-cases/crear-suscripcion.use-case";
import { CrearVacanteUseCase } from "./application/use-cases/crear-vacante.use-case";
import { DescartarVacanteUseCase } from "./application/use-cases/descartar-vacante.use-case";
import { EliminarSuscripcionUseCase } from "./application/use-cases/eliminar-suscripcion.use-case";
import { ExpirarVacantesUseCase } from "./application/use-cases/expirar-vacantes.use-case";
import { ListarMisPublicacionesUseCase } from "./application/use-cases/listar-mis-publicaciones.use-case";
import { ListarSuscripcionesUseCase } from "./application/use-cases/listar-suscripciones.use-case";
import { ListarVacantesUseCase } from "./application/use-cases/listar-vacantes.use-case";
import { PausarSuscripcionUseCase } from "./application/use-cases/pausar-suscripcion.use-case";
import { PausarVacanteUseCase } from "./application/use-cases/pausar-vacante.use-case";
import { PrevisualizarCoincidenciasUseCase } from "./application/use-cases/previsualizar-coincidencias.use-case";
import { ReanudarVacanteUseCase } from "./application/use-cases/reanudar-vacante.use-case";
import { RenovarVacanteUseCase } from "./application/use-cases/renovar-vacante.use-case";
import { VerVacanteUseCase } from "./application/use-cases/ver-vacante.use-case";
import { SUSCRIPCION_REPOSITORY } from "./domain/suscripcion.repository";
import { VACANTE_REPOSITORY } from "./domain/vacante.repository";
import { DrizzleSuscripcionRepository } from "./infrastructure/drizzle-suscripcion.repository";
import { DrizzleVacanteRepository } from "./infrastructure/drizzle-vacante.repository";
import { SuscripcionesController } from "./presentation/suscripciones.controller";
import { VacantesController } from "./presentation/vacantes.controller";

@Module({
  controllers: [VacantesController, SuscripcionesController],
  providers: [
    ListarMisPublicacionesUseCase,
    ListarVacantesUseCase,
    CrearVacanteUseCase,
    ActualizarVacanteUseCase,
    PausarVacanteUseCase,
    ReanudarVacanteUseCase,
    RenovarVacanteUseCase,
    CerrarVacanteUseCase,
    DescartarVacanteUseCase,
    ConsultarAlcanceUseCase,
    VerVacanteUseCase,
    ExpirarVacantesUseCase,
    ExpirarVacantesJob,
    ListarSuscripcionesUseCase,
    CrearSuscripcionUseCase,
    ActualizarSuscripcionUseCase,
    PausarSuscripcionUseCase,
    ActivarSuscripcionUseCase,
    EliminarSuscripcionUseCase,
    PrevisualizarCoincidenciasUseCase,
    { provide: VACANTE_REPOSITORY, useClass: DrizzleVacanteRepository },
    { provide: SUSCRIPCION_REPOSITORY, useClass: DrizzleSuscripcionRepository },
  ],
  exports: [VACANTE_REPOSITORY, SUSCRIPCION_REPOSITORY],
})
export class PublicacionesModule {}
