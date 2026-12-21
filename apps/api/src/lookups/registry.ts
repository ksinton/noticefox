// In-memory lookup registry (architecture §7).
// Loads every lu_* table at boot into O(1) maps so hot paths never JOIN.
// Polls lu_meta.version and atomically swaps the snapshot when it changes.
import { query } from "@noticefox/db";
import type { RowDataPacket } from "@noticefox/db";

interface LuRow extends RowDataPacket { id: number; slug?: string; code?: string; name: string; }
interface StateRow extends RowDataPacket { id: number; code: string; name: string; }
interface MethodRow extends RowDataPacket { id: number; slug: string; name: string; we_can_perform: number; }
interface ProductRow extends RowDataPacket { id: number; slug: string; name: string; price_cents: number; credit_cents: number; active: number; }
interface RuleRow extends RowDataPacket {
  id: number; state_id: number; notice_type_id: number; service_method_id: number;
  min_notice_days: number; statute_cite: string | null; template_slug: string; notes: string | null;
  display_name: string | null; excludes_weekends_holidays: number; lease_can_modify: number; we_send: number;
  mail_buffer_days: number; cure_right: number; reviewed: number;
  sequence_json: string | object | null;
  wait_days?: number | null;   // pre-suit notices: days before suit may be filed (migration 011)
}
interface MetaRow extends RowDataPacket { version: number; }

export interface Registry {
  version: number;
  stateByCode: Map<string, StateRow>;
  stateById: Map<number, StateRow>;
  noticeTypeBySlug: Map<string, LuRow>;
  noticeTypeById: Map<number, LuRow>;
  serviceMethodById: Map<number, MethodRow>;
  letterStatusById: Map<number, LuRow>;
  ledgerTypeBySlug: Map<string, LuRow>;
  productBySlug: Map<string, ProductRow>;
  productById: Map<number, ProductRow>;
  /** (state_id, notice_type_id) -> rule */
  rule: (stateId: number, noticeTypeId: number) => RuleRow | undefined;
}

let current: Registry | null = null;
let timer: ReturnType<typeof setInterval> | null = null;

async function loadSnapshot(): Promise<Registry> {
  const [meta, states, noticeTypes, methods, statuses, ledgerTypes, products, rules] = await Promise.all([
    query<MetaRow>("SELECT version FROM lu_meta WHERE id = 1"),
    query<StateRow>("SELECT id, code, name FROM lu_states"),
    query<LuRow>("SELECT id, slug, name FROM lu_notice_types WHERE active = 1"),
    query<MethodRow>("SELECT id, slug, name, we_can_perform FROM lu_service_methods"),
    query<LuRow>("SELECT id, slug, name FROM lu_letter_statuses"),
    query<LuRow>("SELECT id, slug, name FROM lu_ledger_entry_types"),
    query<ProductRow>("SELECT id, slug, name, price_cents, credit_cents, active FROM lu_products WHERE active = 1"),
    query<RuleRow>("SELECT id, state_id, notice_type_id, service_method_id, min_notice_days, statute_cite, template_slug, notes, display_name, excludes_weekends_holidays, lease_can_modify, we_send, mail_buffer_days, cure_right, reviewed, sequence_json, wait_days FROM lu_notice_rules"),
  ]);

  const ruleMap = new Map<string, RuleRow>();
  for (const r of rules) ruleMap.set(`${r.state_id}:${r.notice_type_id}`, r);

  return {
    version: meta[0]?.version ?? 0,
    stateByCode: new Map(states.map((s) => [s.code, s])),
    stateById: new Map(states.map((s) => [s.id, s])),
    noticeTypeBySlug: new Map(noticeTypes.map((n) => [n.slug!, n])),
    noticeTypeById: new Map(noticeTypes.map((n) => [n.id, n])),
    serviceMethodById: new Map(methods.map((m) => [m.id, m])),
    letterStatusById: new Map(statuses.map((s) => [s.id, s])),
    ledgerTypeBySlug: new Map(ledgerTypes.map((l) => [l.slug!, l])),
    productBySlug: new Map(products.map((p) => [p.slug, p])),
    productById: new Map(products.map((p) => [p.id, p])),
    rule: (stateId, noticeTypeId) => ruleMap.get(`${stateId}:${noticeTypeId}`),
  };
}

export async function initRegistry(pollSeconds = 60): Promise<Registry> {
  current = await loadSnapshot();
  if (timer) clearInterval(timer);
  timer = setInterval(async () => {
    try {
      const meta = await query<MetaRow>("SELECT version FROM lu_meta WHERE id = 1");
      const dbVersion = meta[0]?.version ?? 0;
      if (current && dbVersion !== current.version) {
        current = await loadSnapshot(); // atomic swap
      }
    } catch { /* transient poll failure: keep serving the old snapshot */ }
  }, pollSeconds * 1000);
  timer.unref();
  return current;
}

export function lookups(): Registry {
  if (!current) throw new Error("lookup registry not initialized — call initRegistry() at boot");
  return current;
}

/** Test seam: inject a fixture registry without a database. */
export function __setRegistryForTests(r: Registry): void { current = r; }
export function stopRegistry(): void { if (timer) clearInterval(timer); timer = null; }
