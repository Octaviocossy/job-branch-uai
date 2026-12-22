import { describe, expect, it } from "vitest";
import { diaLocal, differenceInDays, formatearDia, formatearFechaHora, formatearMomento, sumarDias } from "@/utilities/date.utility";

describe("differenceInDays", () => {
  it("returns the number of days between two dates", () => {
    expect(differenceInDays(new Date("2024-05-01"), new Date("2024-04-28"))).toBe(3);
  });

  it("is order-independent", () => {
    expect(differenceInDays(new Date("2024-04-28"), new Date("2024-05-01"))).toBe(3);
  });

  it("returns 0 for the same date", () => {
    expect(differenceInDays(new Date("2024-05-01"), new Date("2024-05-01"))).toBe(0);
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
