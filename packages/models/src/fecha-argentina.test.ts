import { describe, expect, it } from "vitest";
import { hoyArgentina } from "./fecha-argentina";

describe("hoyArgentina", () => {
  it("is still the day before at 01:00 UTC", () => {
    expect(hoyArgentina(new Date("2026-12-23T01:00:00Z"))).toBe("2026-12-22");
  });
});
