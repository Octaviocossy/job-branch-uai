import { Module } from "@nestjs/common";
import { PublicacionesModule } from "../publicaciones/publicaciones.module";
import { EstrategiaEmail } from "./application/estrategias/estrategia-email";
import { EstrategiaInApp } from "./application/estrategias/estrategia-in-app";
import { DespacharPendientesJob } from "./application/jobs/despachar-pendientes.job";
import { CambioEstadoRamaListener } from "./application/listeners/cambio-estado-rama.listener";
import { EvaluacionListener } from "./application/listeners/evaluacion.listener";
import { MensajeEnviadoListener } from "./application/listeners/mensaje-enviado.listener";
import { PersonaCreatedListener } from "./application/listeners/persona-created.listener";
import { RecordatorioPendienteListener } from "./application/listeners/recordatorio-pendiente.listener";
import { VacantePublicadaListener } from "./application/listeners/vacante-publicada.listener";
import { ServicioNotificaciones } from "./application/servicio-notificaciones";
import { AbrirNotificacionUseCase } from "./application/use-cases/abrir-notificacion.use-case";
import { ArchivarNotificacionUseCase } from "./application/use-cases/archivar-notificacion.use-case";
import { ContarNoLeidasUseCase } from "./application/use-cases/contar-no-leidas.use-case";
import { EmitirNotificacionUseCase } from "./application/use-cases/emitir-notificacion.use-case";
import { EnviarEmailsPendientesUseCase } from "./application/use-cases/enviar-emails-pendientes.use-case";
import { GuardarPreferenciasUseCase } from "./application/use-cases/guardar-preferencias.use-case";
import { ListarNotificacionesUseCase } from "./application/use-cases/listar-notificaciones.use-case";
import { MarcarNoLeidaUseCase } from "./application/use-cases/marcar-no-leida.use-case";
import { MarcarTodasLeidasUseCase } from "./application/use-cases/marcar-todas-leidas.use-case";
import { NotificarNuevaVacanteUseCase } from "./application/use-cases/notificar-nueva-vacante.use-case";
import { ReanudarDespachosUseCase } from "./application/use-cases/reanudar-despachos.use-case";
import { RestablecerPreferenciasUseCase } from "./application/use-cases/restablecer-preferencias.use-case";
import { VerPreferenciasUseCase } from "./application/use-cases/ver-preferencias.use-case";
import { CANAL_TIEMPO_REAL, ENVIADOR_EMAIL } from "./domain/canales";
import { NOTIFICACION_REPOSITORY } from "./domain/notificacion.repository";
import { ORIGEN_NOTIFICACION_REPOSITORY } from "./domain/origen-notificacion.repository";
import { PREFERENCIA_REPOSITORY } from "./domain/preferencia.repository";
import { DrizzleNotificacionRepository } from "./infrastructure/drizzle-notificacion.repository";
import { DrizzleOrigenNotificacionRepository } from "./infrastructure/drizzle-origen-notificacion.repository";
import { DrizzlePreferenciaRepository } from "./infrastructure/drizzle-preferencia.repository";
import { NodemailerEnviadorEmail } from "./infrastructure/nodemailer-enviador-email";
import { NotificacionesController } from "./presentation/notificaciones.controller";
import { NotificacionesGateway } from "./presentation/notificaciones.gateway";
import { PreferenciasController } from "./presentation/preferencias.controller";

@Module({
  imports: [PublicacionesModule],
  controllers: [NotificacionesController, PreferenciasController],
  providers: [
    EmitirNotificacionUseCase,
    NotificarNuevaVacanteUseCase,
    ReanudarDespachosUseCase,
    EnviarEmailsPendientesUseCase,
    ListarNotificacionesUseCase,
    ContarNoLeidasUseCase,
    AbrirNotificacionUseCase,
    MarcarNoLeidaUseCase,
    MarcarTodasLeidasUseCase,
    ArchivarNotificacionUseCase,
    VerPreferenciasUseCase,
    GuardarPreferenciasUseCase,
    RestablecerPreferenciasUseCase,
    ServicioNotificaciones,
    EstrategiaInApp,
    EstrategiaEmail,
    VacantePublicadaListener,
    CambioEstadoRamaListener,
    EvaluacionListener,
    RecordatorioPendienteListener,
    MensajeEnviadoListener,
    PersonaCreatedListener,
    DespacharPendientesJob,
    NotificacionesGateway,
    { provide: CANAL_TIEMPO_REAL, useExisting: NotificacionesGateway },
    { provide: ENVIADOR_EMAIL, useClass: NodemailerEnviadorEmail },
    { provide: NOTIFICACION_REPOSITORY, useClass: DrizzleNotificacionRepository },
    { provide: PREFERENCIA_REPOSITORY, useClass: DrizzlePreferenciaRepository },
    { provide: ORIGEN_NOTIFICACION_REPOSITORY, useClass: DrizzleOrigenNotificacionRepository },
  ],
})
export class NotificacionesModule {}
