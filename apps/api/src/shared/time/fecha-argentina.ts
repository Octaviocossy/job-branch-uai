export { hoyArgentina } from "@repo/models";

const FECHA_Y_HORA = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** An instant as a person in Argentina reads it: "12/10/2026, 23:59". */
export function fechaHoraArgentina(momento: Date): string {
  return FECHA_Y_HORA.format(momento);
}
