import type { Recordatorio } from "@repo/models";
import { describe, expect, it } from "vitest";
import { calculateDaysSince, calculateUrgency, debeRefrescarRecordatorio, estaSilenciada } from "./followup.utils";

describe("calculateDaysSince", () => {
  it("counts by the date in Argentina, where it is still the 10th at 01:00 UTC of the 11th", () => {
    expect(calculateDaysSince("2024-05-10", new Date("2024-05-11T01:00:00.000Z"))).toBe(0);
    expect(calculateDaysSince("2024-05-10", new Date("2024-05-11T03:00:00.000Z"))).toBe(1);
  });

  it("returns 0 when the last update was today", () => {
    const now = new Date("2024-05-10T12:00:00.000Z");

    expect(calculateDaysSince("2024-05-10", now)).toBe(0);
  });

  it("returns the number of whole days elapsed", () => {
    const now = new Date("2024-05-20T12:00:00.000Z");

    expect(calculateDaysSince("2024-05-04", now)).toBe(16);
  });

  it("never returns a negative number for a future lastUpdated", () => {
    const now = new Date("2024-05-01T00:00:00.000Z");

    expect(calculateDaysSince("2024-05-10", now)).toBe(0);
  });
});

describe("calculateUrgency", () => {
  const thresholds = { warn: 7, critical: 15 };

  it("returns ok below the warn threshold", () => {
    expect(calculateUrgency(6, thresholds)).toBe("ok");
  });

  it("returns warn at the warn threshold", () => {
    expect(calculateUrgency(7, thresholds)).toBe("warn");
  });

  it("returns warn between the warn and critical thresholds", () => {
    expect(calculateUrgency(14, thresholds)).toBe("warn");
  });

  it("returns critical at the critical threshold", () => {
    expect(calculateUrgency(15, thresholds)).toBe("critical");
  });
});

const WARN = 7;

/** Without a Hito since the 1st, and marked "Hecho" on the 9th, its 8th day of waiting. */
const HECHO: Recordatorio = { id: "r1", ramaId: "rama-1", fechaVencimiento: "2024-01-09", diasInactividad: 8, estado: "resuelto" };

describe("estaSilenciada", () => {
  it.each([
    [8, true],
    [14, true],
    [15, false],
  ])("day %i of a wait resolved on day 8: silenced is %s", (daysSince, silenciada) => {
    expect(estaSilenciada(HECHO, "2024-01-01", daysSince, WARN)).toBe(silenciada);
  });

  it.each([
    ["on a later day than the resolution", "2024-01-10"],
    ["on the day of the resolution", "2024-01-09"],
  ])("ends with a Hito recorded %s", (_caso, lastUpdated) => {
    expect(estaSilenciada(HECHO, lastUpdated, 7, WARN)).toBe(false);
  });

  it("silences nothing without a resolved reminder", () => {
    expect(estaSilenciada(null, "2024-01-01", 8, WARN)).toBe(false);
    expect(estaSilenciada({ ...HECHO, estado: "pendiente" }, "2024-01-01", 8, WARN)).toBe(false);
  });
});

describe("debeRefrescarRecordatorio", () => {
  it("raises a reminder where there is none, or over a resolved one", () => {
    expect(debeRefrescarRecordatorio(null)).toBe(true);
    expect(debeRefrescarRecordatorio(HECHO)).toBe(true);
  });

  it("leaves a pending one as it is", () => {
    expect(debeRefrescarRecordatorio({ ...HECHO, estado: "pendiente" })).toBe(false);
  });
});
