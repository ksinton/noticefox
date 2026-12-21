// Registry rule -> template config. One place so previews, checkout and the
// job worker all render a state's notice identically.
import { asJson } from "@noticefox/db";
import { lookups } from "../lookups/registry.js";
import type { NoticeRuleCfg } from "./landlordTemplate.js";
import type { SequenceStep } from "./jobs.js";

export interface ResolvedRule {
  stateId: number;
  noticeTypeId: number;
  serviceMethodId: number;
  serviceMethodSlug: string;
  cfg: NoticeRuleCfg;
  sequence: SequenceStep[] | null;
  /** Pre-suit notices: the statutory waiting period (null for other types). */
  waitDays: number | null;
}

export function resolveRule(stateCode: string, noticeTypeSlug: string): ResolvedRule | null {
  const lu = lookups();
  const st = lu.stateByCode.get(stateCode);
  const nt = lu.noticeTypeBySlug.get(noticeTypeSlug);
  const rule = st && nt ? lu.rule(st.id, nt.id) : undefined;
  if (!st || !nt || !rule) return null;
  const method = lu.serviceMethodById.get(rule.service_method_id);
  const seq = asJson<{ steps?: SequenceStep[] }>(rule.sequence_json)?.steps ?? null;
  return {
    stateId: st.id,
    noticeTypeId: nt.id,
    serviceMethodId: rule.service_method_id,
    serviceMethodSlug: method?.slug ?? "certified_err",
    cfg: {
      days: rule.min_notice_days,
      excludesWeekendsHolidays: rule.excludes_weekends_holidays === 1,
      leaseCanModify: rule.lease_can_modify === 1,
      weSend: rule.we_send === 1,
      mailBufferDays: rule.mail_buffer_days,
      cureRight: rule.cure_right === 1,
      reviewed: rule.reviewed === 1,
      displayName: rule.display_name ?? "Notice of Nonpayment of Rent",
      statute: rule.statute_cite ?? "state law",
    },
    sequence: seq,
    waitDays: rule.wait_days ?? null,
  };
}
