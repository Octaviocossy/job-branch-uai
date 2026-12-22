import { ArrowRight, Briefcase, CircleCheck, ClipboardCheck, Clock, type LucideIcon, MessageCircle } from "lucide-react";
import type { NotificacionTipo } from "@/models";

interface TipoConfig {
  icon: LucideIcon;
  label: string;
  filtro: string;
  descripcion: string;
  className: string;
}

export const NOTIFICACION_TIPO_CONFIG: Record<NotificacionTipo, TipoConfig> = {
  NUEVA_VACANTE: {
    icon: Briefcase,
    label: "Nueva vacante",
    filtro: "Vacantes",
    descripcion: "Cuando se publica una vacante que coincide con una de tus alertas",
    className: "bg-blue-400/10 text-blue-400",
  },
  CAMBIO_ESTADO_RAMA: {
    icon: ArrowRight,
    label: "Cambio de estado de rama",
    filtro: "Ramas",
    descripcion: "Cuando un proceso avanza o se cierra",
    className: "bg-purple-400/10 text-purple-400",
  },
  RECORDATORIO_SEGUIMIENTO: {
    icon: Clock,
    label: "Recordatorio de seguimiento",
    filtro: "Recordatorios",
    descripcion: "Alertas Anti-Ghosting cuando una rama supera el tiempo de inactividad",
    className: "bg-amber-400/10 text-amber-500",
  },
  MENSAJE_RECIBIDO: {
    icon: MessageCircle,
    label: "Mensaje recibido",
    filtro: "Mensajes",
    descripcion: "Cuando te escriben en el chat de un proceso",
    className: "bg-emerald-400/10 text-emerald-500",
  },
  EVALUACION_PENDIENTE: {
    icon: ClipboardCheck,
    label: "Evaluación pendiente",
    filtro: "Evaluaciones",
    descripcion: "Cuando tenés un test para rendir o para corregir",
    className: "bg-purple-400/10 text-purple-400",
  },
  RESULTADO_EVALUACION: {
    icon: CircleCheck,
    label: "Resultado de evaluación",
    filtro: "Resultados",
    descripcion: "Cuando está disponible el resultado de una evaluación",
    className: "bg-amber-400/10 text-amber-500",
  },
};
