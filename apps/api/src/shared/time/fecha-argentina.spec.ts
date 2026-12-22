import { describe, expect, it } from "vitest";
import { hoyArgentina } from "./fecha-argentina";

describe("hoyArgentina", () => {
  it("is still the same day at 23:30 local time, when UTC has moved on", () => {
    expect(hoyArgentina(new Date("2026-12-22T02:30:00Z"))).toBe("2026-12-21");
  });

  it("changes at local midnight", () => {
    expect(hoyArgentina(new Date("2026-12-22T03:00:00Z"))).toBe("2026-12-22");
  });
});
