-- Statutory pre-suit notices (docs/ARCHITECTURE.md §18.6): California CLRA,
-- Massachusetts c. 93A, Texas DTPA. One rule row each, in its own state only.
-- Checked against primary sources Dec 20 2026 (Cal. Civ. Code § 1782 text,
-- Mass.gov 30-day demand letter guidance, Tex. Bus. & Com. Code § 17.505 text).
-- reviewed = 0 until an attorney has read the templates (DRAFT banner shows).

ALTER TABLE lu_notice_rules
  ADD COLUMN wait_days SMALLINT UNSIGNED NULL,          -- days the recipient gets before suit may be filed
  ADD COLUMN required_elements_json JSON NULL;          -- checklist the wizard and template enforce

INSERT INTO lu_notice_types (id, slug, name, active) VALUES
 (6, 'presuit_ca_clra', 'Pre-Suit Notice — California CLRA (Civ. Code § 1782)', 1),
 (7, 'presuit_ma_93a',  'Pre-Suit Demand — Massachusetts Chapter 93A', 1),
 (8, 'presuit_tx_dtpa', 'Pre-Suit Notice — Texas DTPA (Bus. & Com. Code § 17.505)', 1);

INSERT INTO lu_products (id, slug, name, price_cents, credit_cents, active) VALUES
 (8, 'presuit_notice', 'Pre-Suit Notice — Certified + Evidence Pack + Deadline Tracker', 2999, 0, 1);

INSERT INTO lu_notice_rules
  (state_id, notice_type_id, service_method_id, min_notice_days, statute_cite, template_slug,
   display_name, excludes_weekends_holidays, lease_can_modify, we_send, mail_buffer_days, cure_right, reviewed,
   wait_days, required_elements_json, notes)
VALUES
 (5, 6, 2, 30, 'Cal. Civ. Code § 1782(a)', 'presuit_ca_clra_v1',
  '30-Day Notice and Demand under the Consumers Legal Remedies Act', 0, 0, 1, 5, 0, 0, 30,
  JSON_ARRAY('particular_violations', 'demand_rectify', 'certified_rrr', 'ca_address'),
  'UNREVIEWED. At least 30 days before a damages suit. Certified or registered mail, return receipt requested, to the place where the transaction occurred or the principal place of business in California. Attorney to confirm: electronic return receipt satisfies "return receipt requested".'),
 (21, 7, 2, 30, 'Mass. Gen. Laws c. 93A, § 9(3)', 'presuit_ma_93a_v1',
  '30-Day Demand for Relief under Chapter 93A', 0, 0, 1, 5, 0, 0, 30,
  JSON_ARRAY('claimant_identity', 'unfair_act', 'injury', 'relief_demanded'),
  'UNREVIEWED. Mailed or delivered at least 30 days before suit; certified mail recommended, not required. Not needed if the business has no place of business or assets in MA, or as a counterclaim.'),
 (43, 8, 2, 60, 'Tex. Bus. & Com. Code § 17.505(a)', 'presuit_tx_dtpa_v1',
  '60-Day Notice of Consumer Complaint under the DTPA', 0, 0, 1, 5, 0, 0, 60,
  JSON_ARRAY('specific_complaint', 'economic_damages', 'mental_anguish_damages', 'expenses_and_fees'),
  'UNREVIEWED. At least 60 days before a damages suit; reasonable detail of the specific complaint and the amounts of economic damages, mental-anguish damages and expenses incl. attorney fees. Exception when limitations would run (17.505(b)).');

UPDATE lu_meta SET version = version + 1;
