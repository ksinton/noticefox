-- Landlord notices v1: 5-state pay-or-quit rules (researched Aug 30, 2026).
-- Adds rule fields the invoice flow didn't need, activates late_rent, seeds
-- verified rules for TX, FL, CA, NY, IL. Sources cited in notes / docs.

ALTER TABLE lu_notice_rules
  ADD COLUMN display_name VARCHAR(128) NULL,                 -- state-specific name of the instrument
  ADD COLUMN excludes_weekends_holidays TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN lease_can_modify TINYINT(1) NOT NULL DEFAULT 0, -- lease may set a different period (TX)
  ADD COLUMN we_send TINYINT(1) NOT NULL DEFAULT 1;          -- 0 = prepare-only (service method we can't perform)

-- Activate the pay-or-quit notice type (statutory rent-demand instrument per state)
UPDATE lu_notice_types SET active = 1, name = 'Pay-or-Quit / Rent Demand Notice' WHERE slug = 'late_rent';

-- ============ Verified rules ============
-- TX · Tex. Prop. Code § 24.005: 3 days (lease may shorten/lengthen);
--      delivery incl. regular/registered/certified mail RRR -> we send.
INSERT INTO lu_notice_rules
  (state_id, notice_type_id, service_method_id, min_notice_days, statute_cite, template_slug,
   display_name, excludes_weekends_holidays, lease_can_modify, we_send, notes)
VALUES
  (43, 3, 2, 3, 'Tex. Prop. Code § 24.005', 'payquit_tx_v1',
   '3-Day Notice to Vacate (Pay or Vacate)', 0, 1, 1,
   'Lease may contract for shorter or longer period. Mail service valid (regular, registered, or certified RRR). Notice may demand pay-or-vacate.'),

-- FL · Fla. Stat. § 83.56(3): 3 days EXCLUDING Sat/Sun/legal holidays; notice must be
--      substantially in the statutory form; mailing is valid delivery -> we send.
  (9, 3, 2, 3, 'Fla. Stat. § 83.56(3)', 'payquit_fl_v1',
   '3-Day Notice (Demand for Payment or Possession)', 1, 0, 1,
   'Statutory form language required (substantially). Mailing valid; many practitioners add 5 days when serving by mail — our deadline adds this buffer.'),

-- CA · CCP §§ 1161(2), 1161.1, 1162: 3 COURT days (excl. weekends + judicial holidays);
--      strict content (base rent only, payee name/phone/address, hours); service must be
--      personal / substituted+mail / post+mail. Certified mail alone INVALID -> prepare-only.
  (5, 3, 4, 3, 'Cal. Civ. Proc. Code §§ 1161(2), 1161.1, 1162', 'payquit_ca_v1',
   '3-Day Notice to Pay Rent or Quit', 1, 0, 0,
   'PREPARE-ONLY: certified mail alone is not valid service in CA. Notice must state base rent only (no fees), payee name/address/phone, payment hours & methods. We generate the compliant notice + CCP 1162 service instructions + proof-of-service form, and can mail the post-and-mail mailing copy.'),

-- NY · RPAPL § 711(2) + § 735 (service), RPL § 235-e(d): 14-day written rent demand;
--      service personal / substituted / conspicuous + mail. Certified alone INVALID -> prepare-only.
  (32, 3, 5, 14, 'N.Y. RPAPL §§ 711(2), 735; RPL § 235-e(d)', 'payquit_ny_v1',
   '14-Day Rent Demand', 0, 0, 0,
   'PREPARE-ONLY: certified mail alone is not valid service for the 14-day demand (RPAPL 735 requires personal/substituted/conspicuous + mail). Related product: the RPL 235-e(d) 5-day late notice MUST go by certified mail — that one we can fully send (future notice type).'),

-- IL · 735 ILCS 5/9-209, service per 5/9-211: 5 days; certified or registered mail
--      WITH return receipt is valid service -> we send. Door-posting alone is not.
  (13, 3, 2, 5, '735 ILCS 5/9-209; 5/9-211', 'payquit_il_v1',
   '5-Day Notice (Demand for Rent)', 0, 0, 1,
   'Certified/registered mail with return receipt is valid service; keep the signed receipt. Posting on the door alone is NOT valid service in IL.');

UPDATE lu_meta SET version = version + 1 WHERE id = 1;
