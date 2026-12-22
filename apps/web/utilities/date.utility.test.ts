import { describe, expect, it } from "vitest";
import { diaLocal, diasDesde, formatearDia, formatearFechaHora, formatearMomento, sumarDias } from "@/utilities/date.utility";

describe("diasDesde", () => {
  it("counts whole days, and none for a date written today in Argentina after 21:00", () => {
    // 21:30 of the 22nd in Argentina is already the 23rd in UTC.
    const ahora = new Date("2026-12-23T00:30:00Z");

    expect(diasDesde("2026-12-22", ahora)).toBe(0);
    expect(diasDesde("2026-12-19", ahora)).toBe(3);
  });
});

describe("diaLocal", () => {
  it("pads the month and the day, and sumarDias crosses the month", () => {
    expect(diaLocal(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
    expect(diaLocal(sumarDias(new Date(2026, 0, 31), 1))).toBe("2026-02-01");
  });
});

describe("formatearDia", () => {
  it("keeps the day whatever the time zone", () => {
    expect(formatearDia("2026-10-30")).toBe("30 oct 2026");
  });
});

describe("formatearFechaHora", () => {
  it("keeps the time of any day, on a 24-hour clock", () => {
    expect(formatearFechaHora(new Date(2024, 0, 5, 15, 5))).toBe("5 ene 2024, 15:05");
    expect(formatearFechaHora(new Date(2024, 0, 5, 0, 30))).toBe("5 ene 2024, 00:30");
  });
});

describe("formatearMomento", () => {
  const ahora = new Date(2026, 8, 24, 15, 0);

  it("is relative within the day", () => {
    expect(formatearMomento(new Date(2026, 8, 24, 14, 59, 50), ahora)).toBe("recién");
    expect(formatearMomento(new Date(2026, 8, 24, 14, 40), ahora)).toBe("hace 20 min");
    expect(formatearMomento(new Date(2026, 8, 24, 12, 0), ahora)).toBe("hace 3 h");
  });

  it("is a date before that", () => {
    expect(formatearMomento(new Date(2026, 8, 22, 12, 0), ahora)).toMatch(/22/);
  });
});
