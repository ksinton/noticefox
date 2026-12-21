// stop_personal_v1: a request to stop all contact, for someone being harassed or
// threatened by a person they know. Pure function: (facts, rule) -> HTML.
// Safety rules baked in (ARCHITECTURE.md §18.4): no sender address anywhere in
// the body, no free text, no money or property demand, and the only "next step"
// is the lawful one (protective order, report to law enforcement), which the
// sender can leave out.
import type { StopPersonalRequest, Party } from "@noticefox/shared";
import type { NoticeRuleCfg } from "./landlordTemplate.js";

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function partyBlock(p: Party): string {
  return [p.name, p.addrLine1, p.addrLine2, `${p.city}, ${p.stateCode} ${p.zip}`]
    .filter(Boolean).map((l) => esc(l as string)).join("<br>");
}
function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

export const CHANNEL_LABEL: Record<StopPersonalRequest["channels"][number], string> = {
  phone: "phone calls and voicemails",
  text: "text and app messages",
  email: "email",
  social_media: "social media, including comments, tags and messages",
  in_person: "coming to my home or approaching me in person",
  at_work: "contacting me at my workplace",
  through_others: "contacting me through other people",
  mail: "letters, cards and packages",
};

export function listJoin(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join("; ")}; and ${items[items.length - 1]}`;
}

export function renderStopPersonalHtml(req: StopPersonalRequest, rule: Pick<NoticeRuleCfg, "reviewed">, opts: { todayISO?: string } = {}): string {
  const today = opts.todayISO ?? new Date().toISOString().slice(0, 10);
  const channels = listJoin(req.channels.map((c) => CHANNEL_LABEL[c]));
  const draftBanner = rule.reviewed ? "" :
    `<div class="banner draft">DRAFT — PENDING ATTORNEY REVIEW: this letter's wording has not yet been reviewed by an attorney.</div>`;
  const nextSteps = req.includeNextSteps
    ? `<p>If you contact me again in any way, I intend to seek a protective order and to report the contact to law enforcement.</p>`
    : "";

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  @page { size: letter; margin: 1in; }
  body { font-family: Georgia, "Times New Roman", serif; font-size: 12pt; line-height: 1.5; color: #111; margin: 0; }
  .right { text-align: right; }
  .re { font-weight: bold; margin: 1.4em 0; }
  .sig { margin-top: 1.5em; }
  .banner { border: 2px solid #111; padding: 10px 12px; font-size: 10.5pt; margin: 1.2em 0; }
  .banner.draft { border-style: dashed; }
  .small { font-size: 9pt; color: #444; margin-top: 2em; }
  p { margin: 0 0 1em; }
</style></head>
<body>
${draftBanner}
<p class="right">${longDate(today)}</p>
<div>${partyBlock(req.recipient)}</div>

<p class="re">RE: Request that you stop all contact with ${esc(req.sender.name)}</p>

<p>${esc(req.recipient.name)}:</p>

<p>I am telling you clearly and in writing: <b>stop all contact with me.</b> I do not want to
hear from you or see you, directly or indirectly.</p>

<p>This includes ${channels}. It applies from the day you receive this letter.</p>

<p>Do not reply to this letter.</p>

${nextSteps}
<p>I am sending this letter by certified mail so that there is a record that you received it,
and I am keeping a copy.</p>

<p class="sig">${esc(req.sender.name)}</p>

<p class="small">This letter was mailed by NoticeFox, a letter-mailing service, on the sender's behalf.
NoticeFox does not pass on replies, messages or mail to the sender. NoticeFox is not a law firm
and does not give legal advice.</p>
</body></html>`;
}
