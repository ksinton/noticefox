// The verdict engine: wizard answers -> notice type, service method, deadline.
// Pure function over the lookup registry — no DB access, fully unit-testable.
import type { QuoteRequest, QuoteResponse } from "@noticefox/shared";
import { DISCLAIMER } from "@noticefox/shared";
import { lookups } from "../lookups/registry.js";

export class QuoteError extends Error {
  constructor(public code: string, message: string) { super(message); }
}

/** firstParty is checked by the route schema for business notices; the consumer
 *  stop letter has no first-party attestation, so the engine does not need it. */
export function buildQuote(req: Omit<QuoteRequest, "firstParty">, today = new Date()): QuoteResponse {
  const lu = lookups();

  const state = lu.stateByCode.get(req.stateCode);
  if (!state) throw new QuoteError("unknown_state", `Unknown state code: ${req.stateCode}`);

  const noticeType = lu.noticeTypeBySlug.get(req.noticeTypeSlug);
  if (!noticeType) throw new QuoteError("unknown_notice_type", `Unknown or inactive notice type: ${req.noticeTypeSlug}`);

  const rule = lu.rule(state.id, noticeType.id);
  if (!rule) throw new QuoteError("no_rule", `No rule for ${req.noticeTypeSlug} in ${state.code} yet`);

  const method = lu.serviceMethodById.get(rule.service_method_id);
  if (!method) throw new QuoteError("bad_rule", "Rule points at unknown service method");

  let earliestActionDate: string | null = null;
  if (rule.min_notice_days > 0) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() + rule.min_notice_days);
    earliestActionDate = d.toISOString().slice(0, 10);
  }

  // Product selection is rule-driven:
  //  - prepare-only states (we can't legally serve): FREE prep kit (donation-supported)
  //  - multi-step sequences (dual mailings + timed follow-up): premium full-service
  //  - simple mail-valid notices & demand letters: standard letter products
  const isLandlordNotice = noticeType.slug === "late_rent";
  const weSend = rule.we_send === 1;
  const multiStep = !!rule.sequence_json;
  const productSlugs =
    noticeType.slug === "stop_contact_collector" ? ["stop_collector_certified"]
    : (noticeType.slug ?? "").startsWith("presuit_") ? ["presuit_notice"]
    : noticeType.slug === "stop_contact_personal" ? ["stop_personal_certified"]
    : isLandlordNotice && !weSend ? ["notice_prepare_kit"]
    : isLandlordNotice && multiStep ? ["notice_full_service"]
    : ["letter_evidence", "letter_certified"];
  const products = productSlugs
    .map((slug) => lu.productBySlug.get(slug))
    .filter((p): p is NonNullable<typeof p> => !!p)
    .map((p) => ({ slug: p.slug, name: p.name, priceCents: p.price_cents }));

  return {
    noticeType: noticeType.name,
    state: state.name,
    serviceMethod: method.name,
    serviceMethodSlug: method.slug,
    weCanPerform: method.we_can_perform === 1,
    minNoticeDays: rule.min_notice_days,
    earliestActionDate,
    statuteCite: rule.statute_cite,
    ...(rule.display_name ? { displayName: rule.display_name } : {}),
    weSend: rule.we_send === 1,
    leaseCanModify: rule.lease_can_modify === 1,
    excludesWeekendsHolidays: rule.excludes_weekends_holidays === 1,
    cureRight: rule.cure_right === 1,
    mailBufferDays: rule.mail_buffer_days,
    reviewed: rule.reviewed === 1,
    multiStep,
    products,
    disclaimer: DISCLAIMER,
  };
}
