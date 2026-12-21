-- Free protective-order kit (ARCHITECTURE.md §18.5). Research table: which court
-- order fits which relationship, in each launch state, with the court's own forms.
-- Rows were checked against court and state self-help pages on 2026-12-20 but are
-- reviewed = 0 until an attorney has read them; unreviewed rows print a DRAFT banner.
--
-- The kit itself stores nothing: the customer's answers and incident log go into the
-- PDF and are not saved, so there is no product row and no order.

CREATE TABLE lu_protective_order_types (
  id SMALLINT UNSIGNED PRIMARY KEY,
  slug VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(128) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO lu_protective_order_types (id, slug, name) VALUES
 (1, 'domestic_violence', 'Domestic or Family Violence'),
 (2, 'dating_violence', 'Dating Violence'),
 (3, 'stalking', 'Stalking'),
 (4, 'civil_harassment', 'Civil Harassment');

CREATE TABLE lu_protective_orders (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  state_id SMALLINT UNSIGNED NOT NULL,
  order_type_id SMALLINT UNSIGNED NOT NULL,
  display_name VARCHAR(160) NOT NULL,
  -- RELATIONSHIPS slugs (packages/shared/src/stopPersonal.ts) this order is the usual
  -- fit for, and ones it may also cover. A lookup from the customer's answer, not advice.
  fits_json JSON NOT NULL,
  also_fits_json JSON NOT NULL,
  eligibility TEXT NOT NULL,
  filing_fee_cents INT UNSIGNED NOT NULL DEFAULT 0,
  fee_note VARCHAR(400) NULL,
  forms VARCHAR(400) NOT NULL,
  forms_url VARCHAR(400) NOT NULL,
  info_url VARCHAR(400) NOT NULL,
  where_to_file VARCHAR(400) NOT NULL,
  who_serves VARCHAR(400) NOT NULL,
  help_note VARCHAR(400) NULL,
  statute_cite VARCHAR(200) NOT NULL,
  -- Whether a delivered stop-contact letter is worth attaching as an exhibit.
  prior_notice_counts TINYINT(1) NOT NULL DEFAULT 1,
  reviewed TINYINT(1) NOT NULL DEFAULT 0,
  sort SMALLINT NOT NULL DEFAULT 0,
  UNIQUE KEY uq_po_state_type (state_id, order_type_id),
  FOREIGN KEY (state_id) REFERENCES lu_states(id),
  FOREIGN KEY (order_type_id) REFERENCES lu_protective_order_types(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- California: selfhelp.courts.ca.gov DV and CH pages (checked 2026-12-20).
INSERT INTO lu_protective_orders
  (state_id, order_type_id, display_name, fits_json, also_fits_json, eligibility, filing_fee_cents, fee_note,
   forms, forms_url, info_url, where_to_file, who_serves, help_note, statute_cite, sort)
SELECT s.id, 1, 'Domestic Violence Restraining Order',
  '["current_or_former_partner","family_or_household"]', '[]',
  'For abuse by a spouse or former spouse, someone you live or lived with, someone you date or dated, the other parent of your child, or a close relative (parent, child, sibling, grandparent, in-law).',
  0, 'No filing fee.',
  'DV-100, CLETS-001, DV-109, DV-110 (plus DV-105 if you have children together)',
  'https://selfhelp.courts.ca.gov/DV-restraining-order/forms',
  'https://selfhelp.courts.ca.gov/DV-restraining-order',
  'The superior court in your county. Many courts let you file online.',
  'Someone 18 or older who is not you. The sheriff can serve for free.',
  'Your court''s self-help center can check your forms for free.',
  'Cal. Fam. Code § 6200 et seq.', 1
FROM lu_states s WHERE s.code = 'CA';

INSERT INTO lu_protective_orders
  (state_id, order_type_id, display_name, fits_json, also_fits_json, eligibility, filing_fee_cents, fee_note,
   forms, forms_url, info_url, where_to_file, who_serves, help_note, statute_cite, sort)
SELECT s.id, 4, 'Civil Harassment Restraining Order',
  '["acquaintance_or_friend","neighbor","coworker_or_former_coworker","former_client_or_customer","stranger_or_other"]',
  '["family_or_household"]',
  'For harassment by someone you are not closely related to and have not dated: a neighbor, landlord, coworker, acquaintance, or a more distant relative such as an aunt, uncle or cousin.',
  43500, 'About $435 to $450. Free if the case involves violence, threats of violence or stalking (CH-100 item 13), or with a fee waiver (FW-001).',
  'CH-100, CLETS-001, CH-109, CH-110, CM-010',
  'https://selfhelp.courts.ca.gov/CH-restraining-order/fill-forms',
  'https://selfhelp.courts.ca.gov/CH-restraining-order',
  'The superior court in your county.',
  'Someone 18 or older who is not you. Free sheriff service when the case involves violence, threats or stalking.',
  'Your court''s self-help center can check your forms for free.',
  'Cal. Code Civ. Proc. § 527.6', 2
FROM lu_states s WHERE s.code = 'CA';

-- Massachusetts: mass.gov 209A and 258E pages and the "Am I eligible" handout (checked 2026-12-20).
INSERT INTO lu_protective_orders
  (state_id, order_type_id, display_name, fits_json, also_fits_json, eligibility, filing_fee_cents, fee_note,
   forms, forms_url, info_url, where_to_file, who_serves, help_note, statute_cite, sort)
SELECT s.id, 1, 'Abuse Prevention Order (c. 209A)',
  '["current_or_former_partner","family_or_household"]', '[]',
  'You are or were married, lived together, are related by blood or marriage, have a child together, or had a substantive dating or engagement relationship; and they harmed or tried to harm you physically, put you in fear of imminent serious physical harm, or forced sexual relations.',
  0, 'No filing fee.',
  'G.L. c. 209A application forms: complaint, affidavit, plaintiff confidential information form, defendant information form',
  'https://www.mass.gov/doc/gl-c-209a-abuse-prevention-orderrestraining-order-application-forms/download',
  'https://www.mass.gov/how-to/request-an-abuse-prevention-order',
  'The District, Probate and Family, Superior or Boston Municipal Court for where you live. When courts are closed, your local police station.',
  'The police.',
  'Call the court before emailing forms.',
  'Mass. G.L. c. 209A', 1
FROM lu_states s WHERE s.code = 'MA';

INSERT INTO lu_protective_orders
  (state_id, order_type_id, display_name, fits_json, also_fits_json, eligibility, filing_fee_cents, fee_note,
   forms, forms_url, info_url, where_to_file, who_serves, help_note, statute_cite, sort)
SELECT s.id, 4, 'Harassment Prevention Order (c. 258E)',
  '["acquaintance_or_friend","neighbor","coworker_or_former_coworker","former_client_or_customer","stranger_or_other"]',
  '["current_or_former_partner","family_or_household"]',
  'No relationship needed. Usually three or more willful, malicious acts aimed at you that were meant to and did cause fear, intimidation, abuse or property damage; or one act of a listed crime such as criminal stalking or harassment. List each act separately in your log.',
  0, 'No filing fee.',
  'G.L. c. 258E application forms: complaint, affidavit, plaintiff confidential information form, defendant information form',
  'https://www.mass.gov/doc/gl-c-258e-harassment-prevention-order-application-forms/download',
  'https://www.mass.gov/how-to/request-a-harassment-prevention-order',
  'The District, Superior or Boston Municipal Court for where you live (Juvenile Court if they are under 18). When courts are closed, your local police station.',
  'The police.',
  'Call the court before emailing forms.',
  'Mass. G.L. c. 258E', 2
FROM lu_states s WHERE s.code = 'MA';

-- Texas: Texas State Law Library guide and TexasCourtHelp guide (checked 2026-12-20).
INSERT INTO lu_protective_orders
  (state_id, order_type_id, display_name, fits_json, also_fits_json, eligibility, filing_fee_cents, fee_note,
   forms, forms_url, info_url, where_to_file, who_serves, help_note, statute_cite, sort)
SELECT s.id, 1, 'Protective Order (family or dating violence)',
  '["current_or_former_partner","family_or_household"]', '[]',
  'A spouse, dating partner, family member or member of your household hurt you or threatened to hurt you.',
  0, 'No filing fee.',
  'Texas Protective Order Kit: Application for Protective Order (with declaration), Temporary Ex Parte Protective Order, Protective Order, Respondent Information',
  'https://texaslawhelp.org/sites/default/files/2025-09/protective_order_kit.pdf',
  'https://guides.sll.texas.gov/protective-orders/getting-an-order',
  'A district or county court in the county where you live, where they live, or where it happened.',
  'Law enforcement, arranged by the clerk at no charge. You can''t serve them yourself.',
  'Your county or district attorney''s office often files these for you. Family Violence Legal Line: 1-800-374-4673.',
  'Tex. Fam. Code ch. 71, 81–85', 1
FROM lu_states s WHERE s.code = 'TX';

INSERT INTO lu_protective_orders
  (state_id, order_type_id, display_name, fits_json, also_fits_json, eligibility, filing_fee_cents, fee_note,
   forms, forms_url, info_url, where_to_file, who_serves, help_note, statute_cite, sort)
SELECT s.id, 3, 'Protective Order for Victims of Stalking',
  '["acquaintance_or_friend","neighbor","coworker_or_former_coworker","former_client_or_customer","stranger_or_other"]',
  '["current_or_former_partner","family_or_household"]',
  'For stalking (also sexual assault, trafficking or burglary), whatever your relationship. Texas has no general civil harassment order, so contact that is not stalking may not qualify.',
  0, 'No filing fee.',
  'Application under Code of Criminal Procedure ch. 7B (ask your county or district attorney or the district clerk); standardized order forms from the Office of Court Administration',
  'https://www.txcourts.gov/rules-forms/forms/standardized-protective-order-forms/',
  'https://guides.sll.texas.gov/protective-orders/getting-an-order',
  'A district or county court in the county where you live, where they live, or where it happened.',
  'Law enforcement, arranged by the clerk.',
  'Your county or district attorney''s office can tell you whether what happened counts as stalking.',
  'Tex. Code Crim. Proc. ch. 7B', 2
FROM lu_states s WHERE s.code = 'TX';

UPDATE lu_meta SET version = version + 1;
