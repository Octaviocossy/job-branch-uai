import { DrizzleQueryError } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { describeFailure } from "./describe-failure";

const HASH = "$2b$10$not-a-real-hash";

describe("describeFailure", () => {
  it("names the PostgreSQL code, table and column, and never a row value", () => {
    const causa = Object.assign(new Error(`Failing row contains (${HASH})`), {
      code: "23502",
      table: "usuarios",
      column: "email",
      detail: `Failing row contains (${HASH})`,
    });
    const error = new DrizzleQueryError('insert into "usuarios"', [HASH], causa);

    expect(error.message).toContain(HASH);
    expect(describeFailure(error)).toBe("code=23502 table=usuarios column=email");
  });

  it("names the code of a disk error, without its path", () => {
    expect(describeFailure(Object.assign(new Error("ENOSPC: /srv/uploads/cv.pdf"), { code: "ENOSPC" }))).toBe("code=ENOSPC");
  });

  it("answers unknown when nothing in the error is safe to log", () => {
    expect(describeFailure(new Error(HASH))).toBe("unknown");
    expect(describeFailure(undefined)).toBe("unknown");
  });
});
