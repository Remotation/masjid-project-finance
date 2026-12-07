/** True when Postgres rejected a unique index or unique constraint (SQLSTATE 23505). */
export function isUniqueViolation(error: unknown): boolean {
  const queue = [error];
  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || typeof current !== "object") continue;
    if ("code" in current && (current as { code?: string }).code === "23505") return true;
    if ("cause" in current) queue.push((current as { cause?: unknown }).cause);
  }
  return false;
}
