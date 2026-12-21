// Content screen for free text that ends up inside a letter (ARCHITECTURE.md §18.2).
// Pure function, no DB. Run at preview AND at checkout, so a blocked phrase can
// never be mailed even if someone skips the preview.
//
// Why: pairing a demand (or any letter) with a threat to report a crime or to
// expose someone can be extortion even when the money is owed (Flatley v. Mauro).
// Templates never say these things; this keeps user-typed text from adding them.

export type ScreenKind = "demand" | "stop_collector" | "presuit" | "stop_personal";

export interface ScreenResult {
  ok: boolean;
  /** Plain-language reason, shown in the wizard when ok = false. */
  reason?: string;
  /** The field that tripped the screen. */
  field?: string;
}

/** Threat terms that may not appear in user-typed text in any letter. */
const THREAT_PATTERNS: RegExp[] = [
  /\bpolice\b/i, /\bcriminal(ly)?\b/i, /\bprosecut\w*/i, /\barrest\w*/i, /\bimmigration\b/i,
  /\bICE\b/, /\bdeport\w*/i, /\bexpose\b/i, /\bgo(ing)? public\b/i, /\bjail\b/i, /\bprison\b/i,
  /\bcharges? (filed|against)\b/i, /\breport (you|them) to\b/i,
];

/** Labels that turn a statement of fact into an accusation (defamation risk). */
const LABEL_PATTERNS: RegExp[] = [/\bthief\b/i, /\bfraud(ster)?\b/i, /\bscam(mer)?\b/i, /\bcon ?artist\b/i, /\bcriminal\b/i, /\bliar\b/i];

/** Threats of violence. Only screened where no legitimate fact would use these words:
 *  the harassment letter's only typed text is the two names. (A pre-suit notice may
 *  truthfully say a product "hurt" someone, so it is not screened for these.) */
const VIOLENCE_PATTERNS: RegExp[] = [
  /\bhurt\b/i, /\bkill\w*/i, /\bharm\b/i, /\bbeat (you|them)\b/i, /\bshoot\w*/i, /\bstab\w*/i,
  /\bregret\b/i, /\bwatch (your|ur) back\b/i, /\bfind (you|where)\b/i, /\bor else\b/i,
];

const BLOCK_REASON =
  "Letters can't mention police, criminal charges, immigration or exposing someone. " +
  "Please describe only the facts.";
const LABEL_REASON =
  "Please describe what happened instead of using labels like \"thief\" or \"fraud\".";

const VIOLENCE_REASON = "Letters can't contain threats. Please enter only names and addresses.";

export function screenText(kind: ScreenKind, fields: Record<string, string | undefined>): ScreenResult {
  for (const [field, value] of Object.entries(fields)) {
    if (!value) continue;
    if (THREAT_PATTERNS.some((re) => re.test(value))) return { ok: false, reason: BLOCK_REASON, field };
    if (kind === "stop_personal" && VIOLENCE_PATTERNS.some((re) => re.test(value))) return { ok: false, reason: VIOLENCE_REASON, field };
    if (LABEL_PATTERNS.some((re) => re.test(value))) return { ok: false, reason: LABEL_REASON, field };
  }
  return { ok: true };
}
