/** Notice-deadline math. Some states count calendar days; FL and CA exclude
 *  weekends (+ legal/judicial holidays). Judicial-holiday calendars vary by
 *  county, so we use the federal-holiday superset — always conservative
 *  (a deadline we compute is never EARLIER than the law allows). */

const FEDERAL_HOLIDAYS: ReadonlySet<string> = new Set([
  // 2026
  "2026-01-01", "2026-01-19", "2026-02-16", "2026-05-25", "2026-06-19",
  "2026-07-03", "2026-09-07", "2026-10-12", "2026-11-11", "2026-11-26", "2026-12-25",
  // 2027
  "2027-01-01", "2027-01-18", "2027-02-15", "2027-05-31", "2027-06-18",
  "2027-07-05", "2027-09-06", "2027-10-11", "2027-11-11", "2027-11-25", "2027-12-24", "2027-12-31",
]);

function iso(d: Date): string { return d.toISOString().slice(0, 10); }

function isCounted(d: Date, excludeWeekendsHolidays: boolean): boolean {
  if (!excludeWeekendsHolidays) return true;
  const dow = d.getUTCDay();
  if (dow === 0 || dow === 6) return false;
  return !FEDERAL_HOLIDAYS.has(iso(d));
}

/**
 * Deadline for an N-day notice served on `servedISO`.
 * Day 1 is the day AFTER service. When excluding weekends/holidays, only
 * counted days advance the clock, and if the final day lands on an excluded
 * day it rolls forward to the next counted day.
 */
export function noticeDeadline(servedISO: string, days: number, excludeWeekendsHolidays: boolean): string {
  const d = new Date(servedISO + "T00:00:00Z");
  let counted = 0;
  while (counted < days) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (isCounted(d, excludeWeekendsHolidays)) counted++;
  }
  return iso(d);
}

/** FL practitioner convention: add a mail-service buffer before counting. */
export function withMailBuffer(servedISO: string, bufferDays: number): string {
  const d = new Date(servedISO + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + bufferDays);
  return iso(d);
}
