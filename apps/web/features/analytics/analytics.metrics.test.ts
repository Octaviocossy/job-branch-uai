import { describe, expect, it } from "vitest";
import { conversionRateFor, formatPercent, toCvRoiBars, toFunnelBars, toSourceSlices } from "./analytics.metrics";

describe("formatPercent", () => {
  it("rounds a 0..1 rate to a whole percentage string", () => {
    expect(formatPercent(0.256)).toBe("26%");
    expect(formatPercent(0)).toBe("0%");
    expect(formatPercent(1)).toBe("100%");
  });
});

describe("toFunnelBars", () => {
  it("maps conversion entries to funnel bars with a whole-number pct", () => {
    const bars = toFunnelBars([
      { stage: "Enviado", count: 10, conversionRate: 1 },
      { stage: "Oferta", count: 3, conversionRate: 0.3 },
    ]);

    expect(bars).toEqual([
      { stage: "Enviado", count: 10, pct: 100 },
      { stage: "Oferta", count: 3, pct: 30 },
    ]);
  });
});

describe("conversionRateFor", () => {
  it("finds the rate for a known stage", () => {
    const conversion = [
      { stage: "Enviado" as const, count: 10, conversionRate: 1 },
      { stage: "Oferta" as const, count: 3, conversionRate: 0.3 },
    ];

    expect(conversionRateFor(conversion, "Oferta")).toBe(0.3);
  });

  it("returns 0 for a stage that is not present", () => {
    expect(conversionRateFor([], "Oferta")).toBe(0);
  });
});

describe("toSourceSlices", () => {
  it("renames source/count into recharts-friendly name/value pairs", () => {
    expect(toSourceSlices([{ source: "LinkedIn", count: 5 }])).toEqual([{ name: "LinkedIn", value: 5 }]);
  });
});

describe("toCvRoiBars", () => {
  const frontend = { cvVersionId: "11111111-aaaa-bbbb-cccc-111111111111", cvVersion: "v2.0 — Frontend", postulante: "Ada Lovelace", applications: 4, interviews: 1, roi: 0.25 };
  const senior = { cvVersionId: "22222222-aaaa-bbbb-cccc-222222222222", cvVersion: "v3.0 — Senior", postulante: "Alan Turing", applications: 2, interviews: 2, roi: 1 };

  it("sorts by roi descending, names each version and rounds the pct", () => {
    expect(toCvRoiBars([frontend, senior], false)).toEqual([
      { cvVersionId: senior.cvVersionId, label: "v3.0 — Senior", applications: 2, interviews: 2, pct: 100 },
      { cvVersionId: frontend.cvVersionId, label: "v2.0 — Frontend", applications: 4, interviews: 1, pct: 25 },
    ]);
  });

  it("also says whose version it is when asked to", () => {
    expect(toCvRoiBars([frontend, senior], true).map(({ label }) => label)).toEqual(["v3.0 — Senior — Alan Turing", "v2.0 — Frontend — Ada Lovelace"]);
  });
});
