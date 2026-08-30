-- Payment-check confirmation gate: the final letter of a multi-step sequence
-- NEVER sends without the landlord's affirmative "still unpaid" confirmation.
-- Silence pauses the sequence; it never mails a legal notice.

INSERT INTO lu_job_statuses (id, slug, name) VALUES (6,'blocked','Awaiting Confirmation');
INSERT INTO lu_job_kinds (id, slug, name) VALUES (4,'send_confirmation_request','Send Payment-Check Confirmation Request');

CREATE TABLE sequence_confirmations (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  letter_id BIGINT UNSIGNED NOT NULL,
  job_id BIGINT UNSIGNED NOT NULL,           -- the blocked mail job this gate controls
  token_hash CHAR(64) NOT NULL UNIQUE,
  requested_at DATETIME(3) NULL,             -- when the email/SMS ask went out
  confirmed_at DATETIME(3) NULL,             -- landlord said "still unpaid — send it"
  cancelled_at DATETIME(3) NULL,             -- landlord said "they paid — stop"
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (letter_id) REFERENCES letters(id),
  FOREIGN KEY (job_id) REFERENCES scheduled_jobs(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- IA: final step is confirmation-gated, ask 2 days ahead
UPDATE lu_notice_rules SET sequence_json = JSON_OBJECT(
  'steps', JSON_ARRAY(
    JSON_OBJECT('step','mail','classes',JSON_ARRAY('first_class','certified_err'),'doc','primary'),
    JSON_OBJECT('step','wait','days',7,'reason','3-day cure + 4-day mail deemed-service buffer'),
    JSON_OBJECT('step','mail','classes',JSON_ARRAY('first_class','certified_err'),'doc','second_notice',
                'template','ia_notice_to_quit_648_3','pending_template',TRUE,
                'requires_confirmation',TRUE,'confirm_lead_days',2)
  ),
  'note','Iowa two-notice track: § 562A.27(2) nonpayment notice (dual mail), then § 648.3 notice to quit (confirmation-gated). Second-notice template pending attorney review.'
) WHERE state_id = 15 AND notice_type_id = 3;

UPDATE lu_meta SET version = version + 1 WHERE id = 1;
