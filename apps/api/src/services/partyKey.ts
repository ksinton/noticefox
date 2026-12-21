// Comparable keys for encrypted party data: HMAC-SHA256 over a normalised
// name + address. Used to enforce "one stop letter per sender per recipient"
// without storing anything readable (ARCHITECTURE.md §18.4).
import { createHmac } from "node:crypto";
import type { Party } from "@noticefox/shared";

let secret = "";
export function configurePartyKeys(s: string): void { secret = s; }

function norm(s: string | undefined): string {
  return (s ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\b(street)\b/g, "st").replace(/\b(avenue)\b/g, "ave").replace(/\b(road)\b/g, "rd")
    .replace(/\b(apartment|apt|unit|suite|ste)\b/g, "#").replace(/[^a-z0-9#]+/g, "");
}

export function partyKey(p: Party): string {
  const k = secret || process.env.SESSION_SECRET;
  if (!k) throw new Error("party keys not configured");
  const basis = [norm(p.name), norm(p.addrLine1), norm(p.addrLine2), norm(p.city), p.stateCode.toUpperCase(), p.zip.slice(0, 5)].join("|");
  return createHmac("sha256", k).update(basis).digest("hex");
}
