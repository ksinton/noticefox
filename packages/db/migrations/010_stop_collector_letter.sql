-- Consumer's "stop contacting me" letter to a debt collector, FDCPA § 1692c(c)
-- (docs/ARCHITECTURE.md §18.3). One national template; one rule row per
-- jurisdiction so a state debt-collection law can be cited later per state.
-- reviewed = 0 everywhere until an attorney has read the template (DRAFT banner).

INSERT INTO lu_notice_types (id, slug, name, active) VALUES
 (5, 'stop_contact_collector', 'Stop Contact Letter — Debt Collector', 1);

INSERT INTO lu_products (id, slug, name, price_cents, credit_cents, active) VALUES
 (7, 'stop_collector_certified', 'Debt Collector Stop Letter — Certified + Evidence Pack', 1499, 0, 1);

INSERT INTO lu_notice_rules
  (state_id, notice_type_id, service_method_id, min_notice_days, statute_cite, template_slug,
   display_name, excludes_weekends_holidays, lease_can_modify, we_send, mail_buffer_days, cure_right, reviewed, notes)
SELECT s.id, 5, 2, 0, '15 U.S.C. § 1692c(c)', 'stop_collector_v1',
       'Request to Stop Contact (Fair Debt Collection Practices Act)', 0, 0, 1, 0, 0, 0,
       'UNREVIEWED. Federal; same template in every state. CFPB recommends certified mail with return receipt. State collection law cite: not yet researched.'
FROM lu_states s;

UPDATE lu_meta SET version = version + 1;
