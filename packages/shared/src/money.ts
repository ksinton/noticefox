/** All money is INT cents. These helpers are the only formatting path. */
export function centsToUsd(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100).toLocaleString("en-US");
  return `${sign}$${dollars}.${String(abs % 100).padStart(2, "0")}`;
}
export function assertCents(n: number): number {
  if (!Number.isInteger(n)) throw new Error(`money must be integer cents, got ${n}`);
  return n;
}
