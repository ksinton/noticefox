-- Personal harassment and threats stop-contact letter (ARCHITECTURE.md §18.4).
-- Mailed from Notice Fox's return address (app_settings), never the sender's.
-- One rule row per jurisdiction so each state's stalking/harassment notice rule can
-- be recorded later; reviewed = 0 until an attorney has read the template.

INSERT INTO lu_notice_types (id, slug, name, active) VALUES
 (9, 'stop_contact_personal', 'Stop Contact Letter — Harassment or Threats', 1);

INSERT INTO lu_products (id, slug, name, price_cents, credit_cents, active) VALUES
 (9, 'stop_personal_certified', 'Stop Contact Letter — Certified + Evidence Pack, Sent From Our Address', 1999, 0, 1);

INSERT INTO lu_notice_rules
  (state_id, notice_type_id, service_method_id, min_notice_days, statute_cite, template_slug,
   display_name, excludes_weekends_holidays, lease_can_modify, we_send, mail_buffer_days, cure_right, reviewed, notes)
SELECT s.id, 9, 2, 0, NULL, 'stop_personal_v1',
       'Request to Stop All Contact', 0, 0, 1, 0, 0, 0,
       'UNREVIEWED. Not a court order. Whether a prior request to stop counts in this state''s stalking/harassment statute: not yet researched (e.g. OK 21 O.S. § 1173 does).'
FROM lu_states s;

-- Abuse guards: one stop letter per sender per recipient. Party data is encrypted,
-- so these are HMAC-SHA256 keys of the normalised name + address, never plaintext.
ALTER TABLE letters
  ADD COLUMN recipient_key CHAR(64) NULL,
  ADD COLUMN sender_key CHAR(64) NULL,
  ADD KEY idx_letters_recipient_key (notice_type_id, recipient_key);

INSERT INTO lu_review_reasons (id, slug, name) VALUES
 (5, 'repeat_recipient', 'Recipient Already Sent a Stop Letter by Someone Else');

UPDATE lu_meta SET version = version + 1;
