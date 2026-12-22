import { Module } from "@nestjs/common";
import { EvaluacionesJob } from "./application/jobs/evaluaciones.job";
import { EvaluacionCorregidaListener } from "./application/listeners/evaluacion-corregida.listener";
import { RamaCerradaListener } from "./application/listeners/rama-cerrada.listener";
import { ActualizarPlantillaUseCase } from "./application/use-cases/actualizar-plantilla.use-case";
import { ArchivarPlantillaUseCase } from "./application/use-cases/archivar-plantilla.use-case";
import { AsignarEvaluacionUseCase } from "./application/use-cases/asignar-evaluacion.use-case";
import { CalificarRespuestaUseCase } from "./application/use-cases/calificar-respuesta.use-case";
import { CerrarEvaluacionesDeRamaUseCase } from "./application/use-cases/cerrar-evaluaciones-de-rama.use-case";
import { CerrarPendientesUseCase } from "./application/use-cases/cerrar-pendientes.use-case";
import { ConsolidarPendientesUseCase } from "./application/use-cases/consolidar-pendientes.use-case";
import { ConsolidarResultadosUseCase } from "./application/use-cases/consolidar-resultados.use-case";
import { CrearPlantillaUseCase } from "./application/use-cases/crear-plantilla.use-case";
import { DerivarPlantillaUseCase } from "./application/use-cases/derivar-plantilla.use-case";
import { DescartarPlantillaUseCase } from "./application/use-cases/descartar-plantilla.use-case";
import { EmitirVeredictoUseCase } from "./application/use-cases/emitir-veredicto.use-case";
import { EntregarEvaluacionUseCase } from "./application/use-cases/entregar-evaluacion.use-case";
import { IniciarEvaluacionUseCase } from "./application/use-cases/iniciar-evaluacion.use-case";
import { ListarEvaluacionesUseCase } from "./application/use-cases/listar-evaluaciones.use-case";
import { ListarPlantillasUseCase } from "./application/use-cases/listar-plantillas.use-case";
import { ListarPlantillasCompatiblesUseCase } from "./application/use-cases/listar-plantillas-compatibles.use-case";
import { PonerAlDiaUseCase } from "./application/use-cases/poner-al-dia.use-case";
import { PublicarPlantillaUseCase } from "./application/use-cases/publicar-plantilla.use-case";
import { RecordarVencimientosUseCase } from "./application/use-cases/recordar-vencimientos.use-case";
import { RegistrarRespuestaUseCase } from "./application/use-cases/registrar-respuesta.use-case";
import { VerCorreccionUseCase } from "./application/use-cases/ver-correccion.use-case";
import { VerEvaluacionUseCase } from "./application/use-cases/ver-evaluacion.use-case";
import { VerIntentoUseCase } from "./application/use-cases/ver-intento.use-case";
import { VerPlantillaUseCase } from "./application/use-cases/ver-plantilla.use-case";
import { VerResultadoUseCase } from "./application/use-cases/ver-resultado.use-case";
import { CATALOGO_PLANTILLAS } from "./domain/catalogo-plantillas.repository";
import { REPOSITORIO_EVALUACIONES } from "./domain/evaluaciones.repository";
import { REPOSITORIO_RESULTADOS } from "./domain/resultados.repository";
import { DrizzleCatalogoPlantillas } from "./infrastructure/drizzle-catalogo-plantillas.repository";
import { DrizzleRepositorioEvaluaciones } from "./infrastructure/drizzle-evaluaciones.repository";
import { DrizzleRepositorioResultados } from "./infrastructure/drizzle-resultados.repository";
import { CorreccionController } from "./presentation/correccion.controller";
import { EvaluacionesController } from "./presentation/evaluaciones.controller";
import { PlantillasController } from "./presentation/plantillas.controller";
import { RendicionController } from "./presentation/rendicion.controller";

@Module({
  controllers: [PlantillasController, EvaluacionesController, RendicionController, CorreccionController],
  providers: [
    ListarPlantillasUseCase,
    VerPlantillaUseCase,
    CrearPlantillaUseCase,
    ActualizarPlantillaUseCase,
    PublicarPlantillaUseCase,
    DerivarPlantillaUseCase,
    ArchivarPlantillaUseCase,
    DescartarPlantillaUseCase,
    ListarEvaluacionesUseCase,
    ListarPlantillasCompatiblesUseCase,
    VerEvaluacionUseCase,
    AsignarEvaluacionUseCase,
    IniciarEvaluacionUseCase,
    VerIntentoUseCase,
    RegistrarRespuestaUseCase,
    EntregarEvaluacionUseCase,
    VerCorreccionUseCase,
    CalificarRespuestaUseCase,
    EmitirVeredictoUseCase,
    CerrarEvaluacionesDeRamaUseCase,
    RamaCerradaListener,
    PonerAlDiaUseCase,
    CerrarPendientesUseCase,
    RecordarVencimientosUseCase,
    VerResultadoUseCase,
    ConsolidarResultadosUseCase,
    ConsolidarPendientesUseCase,
    EvaluacionCorregidaListener,
    EvaluacionesJob,
    { provide: CATALOGO_PLANTILLAS, useClass: DrizzleCatalogoPlantillas },
    { provide: REPOSITORIO_EVALUACIONES, useClass: DrizzleRepositorioEvaluaciones },
    { provide: REPOSITORIO_RESULTADOS, useClass: DrizzleRepositorioResultados },
  ],
})
export class EvaluacionesModule {}
