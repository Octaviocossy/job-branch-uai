import { hoyArgentina } from "@repo/models";

/** Days from a date the API recorded (`YYYY-MM-DD`) until today. The API records its dates in Argentina. */
export function diasDesde(dia: string, ahora: Date = new Date()): number {
  return Math.max(0, Math.round((Date.parse(hoyArgentina(ahora)) - Date.parse(dia)) / (1000 * 60 * 60 * 24)));
}

/** `YYYY-MM-DD` of a moment, in the browser's own calendar. */
export function diaLocal(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");

  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

export function sumarDias(fecha: Date, dias: number): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias);
}

/** Formats a calendar day (`YYYY-MM-DD`) without letting the time zone move it to the day before. */
export function formatearDia(dia: string): string {
  const fecha = new Date(`${dia}T00:00:00`);
  const mes = fecha.toLocaleDateString("es-AR", { month: "short" });

  return `${fecha.getDate()} ${mes} ${fecha.getFullYear()}`;
}

/** The day and the time of a moment, whatever day it was: "24 sept 2026, 15:05". */
export function formatearFechaHora(momento: Date): string {
  const hora = momento.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

  return `${formatearDia(diaLocal(momento))}, ${hora}`;
}

/** "hace 20 min" within the day, the date before that. */
export function formatearMomento(momento: Date, ahora: Date): string {
  if (diaLocal(momento) !== diaLocal(ahora)) {
    return momento.toLocaleDateString("es-AR", { weekday: "short", day: "numeric", month: "short" });
  }

  const minutos = Math.floor((ahora.getTime() - momento.getTime()) / 60_000);

  if (minutos < 1) return "recién";

  return minutos < 60 ? `hace ${minutos} min` : `hace ${Math.floor(minutos / 60)} h`;
}
