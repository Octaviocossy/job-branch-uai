import type { UpdateCvVersionInput } from "@repo/models";

/** Whether a change reaches what its branches read live: the name and the cover letter (invariant 27). */
export function tocaCamposCongelados({ name, cartaPresentacion }: UpdateCvVersionInput): boolean {
  return name !== undefined || cartaPresentacion !== undefined;
}
