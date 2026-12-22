import type { ApplicationStatus, Conversion, ProfileRoi, SkillGap, SourceDistribution, TechHeatmap, UserStats } from "@repo/models";
import type { AnalyticsApplicationRow } from "../domain/analytics-read.repository";

export const FUNNEL_STAGES: ApplicationStatus[] = ["Enviado", "RRHH", "Entrevista Técnica", "Oferta"];

const ADVANCED_STATUSES: ApplicationStatus[] = ["Entrevista Técnica", "RRHH", "Oferta"];

const DEFAULT_SOURCE = "Otro";

const TOP_N_TECHNOLOGIES = 10;

export interface TechCounts {
  technology: string;
  applications: number;
  rejections: number;
  advances: number;
}

function reachedStages(row: AnalyticsApplicationRow): Set<ApplicationStatus> {
  return new Set<ApplicationStatus>([row.status, ...row.hitoStatuses]);
}

export function foldConversion(rows: AnalyticsApplicationRow[]): Conversion[] {
  const total = rows.length;

  return FUNNEL_STAGES.map((stage) => {
    const count = rows.filter((row) => reachedStages(row).has(stage)).length;

    return { stage, count, conversionRate: total === 0 ? 0 : count / total };
  });
}

/** Only the versions that were sent somewhere: an unused one has no success rate to speak of (RF_Core_11 rule 1). */
export function foldProfileRoi(rows: AnalyticsApplicationRow[]): ProfileRoi[] {
  const byCvVersion = new Map<string, [AnalyticsApplicationRow, ...AnalyticsApplicationRow[]]>();

  for (const row of rows) {
    const group = byCvVersion.get(row.cvVersionId);

    if (group) {
      group.push(row);
    } else {
      byCvVersion.set(row.cvVersionId, [row]);
    }
  }

  return Array.from(byCvVersion.values())
    .map((group) => {
      const [{ cvVersionId, cvVersion, postulante }] = group;
      const applications = group.length;
      const interviews = group.filter((row) => row.entrevistaObtenida).length;

      return { cvVersionId, cvVersion, postulante, applications, interviews, roi: interviews / applications };
    })
    .sort((a, b) => b.roi - a.roi);
}

/** Case and outer spaces do not make two technologies or skills different. */
function claveDe(nombre: string): string {
  return nombre.trim().toLowerCase();
}

/** One entry per technology, shown with the first spelling met; a branch counts once for it. */
export function computeTechCounts(rows: AnalyticsApplicationRow[]): TechCounts[] {
  const counts = new Map<string, TechCounts>();

  for (const row of rows) {
    const porClave = new Map<string, string>();

    for (const technology of row.techStack) {
      const clave = claveDe(technology);
      porClave.set(clave, porClave.get(clave) ?? technology.trim());
    }

    for (const [clave, technology] of porClave) {
      const entry = counts.get(clave) ?? { technology, applications: 0, rejections: 0, advances: 0 };

      entry.applications += 1;

      if (row.status === "Rechazado") {
        entry.rejections += 1;
      } else if (ADVANCED_STATUSES.includes(row.status)) {
        entry.advances += 1;
      }

      counts.set(clave, entry);
    }
  }

  return Array.from(counts.values());
}

export function heatmapScore(entry: TechCounts): number {
  return entry.advances - entry.rejections;
}

/** The tests approved and failed of each technology, one per result, under the key of its name. */
function contarTests(rows: AnalyticsApplicationRow[]): Map<string, { technology: string; testsPassed: number; testsFailed: number }> {
  const tests = new Map<string, { technology: string; testsPassed: number; testsFailed: number }>();

  for (const { tecnologia, aprobada } of rows.flatMap((row) => row.resultados)) {
    const clave = claveDe(tecnologia);
    const entry = tests.get(clave) ?? { technology: tecnologia, testsPassed: 0, testsFailed: 0 };
    entry[aprobada ? "testsPassed" : "testsFailed"] += 1;
    tests.set(clave, entry);
  }

  return tests;
}

/** Whether a branch of the technology advanced or was rejected. */
function conProcesos(entry: TechHeatmap): boolean {
  return entry.advances > 0 || entry.rejections > 0;
}

/** What the processes say of each technology, beside what its tests measured; those with only tests go last. */
export function foldTechHeatmap(rows: AnalyticsApplicationRow[], topN = TOP_N_TECHNOLOGIES): TechHeatmap[] {
  const tests = contarTests(rows);
  const conAplicaciones = computeTechCounts(rows).map((entry) => {
    const clave = claveDe(entry.technology);
    const { testsPassed = 0, testsFailed = 0 } = tests.get(clave) ?? {};
    tests.delete(clave);

    return { ...entry, testsPassed, testsFailed };
  });
  const soloEnTests = Array.from(tests.values(), (entry) => ({ ...entry, applications: 0, rejections: 0, advances: 0 }));

  return (
    [...conAplicaciones, ...soloEnTests]
      // A technology that nothing has happened to yet says nothing either way.
      .filter((entry) => conProcesos(entry) || entry.testsPassed > 0 || entry.testsFailed > 0)
      .sort((a, b) => Number(conProcesos(b)) - Number(conProcesos(a)) || b.rejections - a.rejections)
      .slice(0, topN)
  );
}

/** Each Postulante's latest result per technology, with the branch that measured it. */
function ultimasMediciones(rows: AnalyticsApplicationRow[]) {
  const porPostulante = new Map<string, { ramaId: string; tecnologia: string; aprobada: boolean; fecha: Date }>();

  for (const { id, postulanteId, resultados } of rows) {
    for (const resultado of resultados) {
      const clave = JSON.stringify([postulanteId, claveDe(resultado.tecnologia)]);
      const anterior = porPostulante.get(clave);

      if (!anterior || anterior.fecha < resultado.fecha) {
        porPostulante.set(clave, { ramaId: id, ...resultado });
      }
    }
  }

  return porPostulante;
}

/**
 * A branch lacks a skill when its Feedback names it, or when it was rejected while asking for a technology that is
 * rejected more often than it advances. A measurement beats both: the skill of a Postulante whose latest test of it
 * was approved is no gap of theirs, and a failed one is a gap of the branch that measured it, marked as measured. A
 * branch counts once per skill, however many ways it got there; the first spelling met is the one shown.
 */
export function foldSkillGaps(rows: AnalyticsApplicationRow[]): SkillGap[] {
  const rechazadas = new Set(
    computeTechCounts(rows)
      .filter((entry) => entry.rejections > entry.advances)
      .map((entry) => claveDe(entry.technology)),
  );
  const mediciones = ultimasMediciones(rows);
  const gaps = new Map<string, { skill: string; ramas: Set<string>; measured: boolean }>();

  const sumar = (skill: string, ramaId: string, measured: boolean) => {
    const clave = claveDe(skill);

    if (clave) {
      const gap = gaps.get(clave) ?? { skill: skill.trim(), ramas: new Set<string>(), measured: false };
      gap.ramas.add(ramaId);
      gap.measured ||= measured;
      gaps.set(clave, gap);
    }
  };

  for (const row of rows) {
    const inferidas = row.status === "Rechazado" ? row.techStack.filter((technology) => rechazadas.has(claveDe(technology))) : [];

    for (const skill of [...row.habilidadesFaltantes, ...inferidas]) {
      if (!mediciones.get(JSON.stringify([row.postulanteId, claveDe(skill)]))?.aprobada) {
        sumar(skill, row.id, false);
      }
    }
  }

  // After what was inferred, so that a gap keeps the spelling it was already shown with.
  for (const { ramaId, tecnologia, aprobada } of mediciones.values()) {
    if (!aprobada) {
      sumar(tecnologia, ramaId, true);
    }
  }

  return Array.from(gaps.values())
    .map(({ skill, ramas, measured }) => ({ skill, missingCount: ramas.size, measured }))
    .sort((a, b) => b.missingCount - a.missingCount || a.skill.localeCompare(b.skill));
}

export function foldSourceDistribution(rows: AnalyticsApplicationRow[]): SourceDistribution[] {
  const counts = new Map<string, number>();

  for (const row of rows) {
    const source = row.source ?? DEFAULT_SOURCE;
    counts.set(source, (counts.get(source) ?? 0) + 1);
  }

  return Array.from(counts.entries()).map(([source, count]) => ({ source, count }));
}

export function foldUserStats(rows: AnalyticsApplicationRow[]): UserStats {
  const totalInterviews = rows.filter((row) => row.entrevistaObtenida).length;
  const roiGlobal = rows.length === 0 ? 0 : totalInterviews / rows.length;
  const gapHabilidades = foldSkillGaps(rows).map((gap) => gap.skill);

  return { roiGlobal, gapHabilidades };
}
