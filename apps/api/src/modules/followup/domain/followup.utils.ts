import type { FollowupThresholds, FollowupUrgency, Recordatorio } from "@repo/models";

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function calculateDaysSince(lastUpdated: string, now: Date = new Date()): number {
  const elapsedMs = now.getTime() - new Date(lastUpdated).getTime();

  return Math.max(0, Math.floor(elapsedMs / MS_PER_DAY));
}

export function calculateUrgency(daysSince: number, thresholds: FollowupThresholds): FollowupUrgency {
  if (daysSince >= thresholds.critical) {
    return "critical";
  }

  if (daysSince >= thresholds.warn) {
    return "warn";
  }

  return "ok";
}

/**
 * "Hecho" silences a branch for one warning period. A later Hito ends the silence: the Recordatorio was
 * resolved for a wait that is already over.
 */
export function estaSilenciada(recordatorio: Recordatorio | null, lastUpdated: string, daysSince: number, warn: number): boolean {
  return recordatorio?.estado === "resuelto" && recordatorio.fechaVencimiento > lastUpdated && daysSince - recordatorio.diasInactividad < warn;
}

/** A reminder is raised when there is none, or over a resolved one; ask `estaSilenciada` first. */
export function debeRefrescarRecordatorio(existing: Recordatorio | null): boolean {
  return !existing || existing.estado === "resuelto";
}

export function todayIsoDate(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}
