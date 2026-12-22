import { describe, expect, it } from "vitest";
import { tecnologiasRequeridasSchema, tecnologiasSchema } from "./tecnologia.schema";

describe("tecnologiasSchema", () => {
  it("sorts and removes repeats, so equal selections compare equal", () => {
    expect(tecnologiasSchema.parse(["React", "Docker", "React"])).toEqual(tecnologiasSchema.parse(["Docker", "React"]));
  });

  it("rejects a technology outside the catalog", () => {
    expect(tecnologiasSchema.safeParse(["Reactt"]).success).toBe(false);
  });

  it("accepts an empty selection, which a draft may have", () => {
    expect(tecnologiasSchema.parse([])).toEqual([]);
  });
});

describe("tecnologiasRequeridasSchema", () => {
  it("needs at least one technology", () => {
    expect(tecnologiasRequeridasSchema.safeParse([]).success).toBe(false);
  });
});
