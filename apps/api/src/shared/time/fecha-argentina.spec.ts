import { describe, expect, it } from "vitest";
import { fechaHoraArgentina, hoyArgentina } from "./fecha-argentina";

describe("hoyArgentina", () => {
  it("is still the same day at 23:30 local time, when UTC has moved on", () => {
    expect(hoyArgentina(new Date("2026-12-22T02:30:00Z"))).toBe("2026-12-21");
  });

  it("changes at local midnight", () => {
    expect(hoyArgentina(new Date("2026-12-22T03:00:00Z"))).toBe("2026-12-22");
  });
});

describe("fechaHoraArgentina", () => {
  it("writes an instant as the local day and time", () => {
    expect(fechaHoraArgentina(new Date("2026-12-10T02:59:00Z"))).toBe("09/12/2026, 23:59");
  });

  it("writes midnight as 00:00 of the day that starts", () => {
    expect(fechaHoraArgentina(new Date("2026-12-22T03:00:00Z"))).toBe("22/12/2026, 00:00");
  });
});
