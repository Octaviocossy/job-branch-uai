import { describe, expect, it } from "vitest";
import { aCsv } from "./csv.utility";

describe("aCsv", () => {
  it("separates with semicolons and quotes every cell", async () => {
    expect(await aCsv(["Fecha", "Usuario"], [["22/12/2026", 'Ana "Any" Ruiz; RRHH']]).text()).toContain('"Fecha";"Usuario"\r\n"22/12/2026";"Ana ""Any"" Ruiz; RRHH"');
  });

  it("keeps a spreadsheet from running a cell as a formula", async () => {
    expect(await aCsv(["Usuario"], [["=HYPERLINK(1)"]]).text()).toContain(`"'=HYPERLINK(1)"`);
  });
});
