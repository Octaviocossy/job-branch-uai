import { describe, expect, it } from "vitest";
import { criteriosDe, criteriosToParams } from "@/utilities/criterios.utility";

describe("criteriosToParams", () => {
  it("joins the technologies in one parameter and keeps the rest", () => {
    expect(criteriosToParams({ tecnologias: ["C#", "Go"], modalidad: "Remoto" })).toEqual({ tecnologias: "C#,Go", modalidad: "Remoto", seniority: undefined });
  });
});

describe("criteriosDe", () => {
  it("turns an empty choice into no criterion", () => {
    expect(criteriosDe(["Go"], "", null)).toEqual({ tecnologias: ["Go"], modalidad: undefined, seniority: undefined });
  });
});
