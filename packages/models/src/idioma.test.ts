import { describe, expect, it } from "vitest";
import { z } from "zod";
import "./index";

describe("the language of validation messages", () => {
  it("is Spanish for a schema that names no message", () => {
    expect(z.string().safeParse(1).error?.issues[0]?.message).toMatch(/^Entrada inválida/);
  });
});
