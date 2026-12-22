const SAFE_FIELDS = ["code", "table", "column", "constraint"] as const;

/** What can be logged about a failed restore. The messages of Drizzle and PostgreSQL errors carry row values, so none is used. */
export function describeFailure(error: unknown): string {
  const source = ((error as Error | undefined)?.cause ?? error) as Record<string, unknown> | undefined;

  return (
    SAFE_FIELDS.filter((field) => source?.[field])
      .map((field) => `${field}=${source?.[field]}`)
      .join(" ") || "unknown"
  );
}
