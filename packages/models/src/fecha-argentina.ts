const formato = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit" });

/** Today's date in Argentina as `YYYY-MM-DD`. The UTC date is already tomorrow from 21:00 local time on. */
export function hoyArgentina(ahora: Date = new Date()): string {
  return formato.format(ahora);
}
