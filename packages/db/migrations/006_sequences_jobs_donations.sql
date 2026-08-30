-- Multi-step notice sequences (dual mailings + timed follow-up notices),
-- the scheduled-jobs table that executes them, premium/free products, and
-- feature-request capture for the free prepare-kit states.

-- A rule may define a multi-step service sequence (steps executed in order;
-- "wait" steps are realized as scheduled_jobs rows).
ALTER TABLE lu_notice_rules ADD COLUMN sequence_json JSON NULL;

-- Iowa: BOTH regular AND certified mailing on day 0, then after the cure
-- period a second Notice to Quit (Iowa Code § 648.3) before filing.
UPDATE lu_notice_rules SET sequence_json = JSON_OBJECT(
  'steps', JSON_ARRAY(
    JSON_OBJECT('step','mail','classes',JSON_ARRAY('first_class','certified_err'),'doc','primary'),
    JSON_OBJECT('step','wait','days',7,'reason','3-day cure + 4-day mail deemed-service buffer'),
    JSON_OBJECT('step','mail','classes',JSON_ARRAY('first_class','certified_err'),'doc','second_notice',
                'template','ia_notice_to_quit_648_3','pending_template',TRUE)
  ),
  'note','Iowa two-notice track: § 562A.27(2) nonpayment notice (dual mail), then § 648.3 notice to quit. Second-notice template pending attorney review.'
) WHERE state_id = 15 AND notice_type_id = 3;

-- Products: premium multi-step + free prepare kit
INSERT INTO lu_products (id, slug, name, price_cents, credit_cents, active) VALUES
 (5,'notice_full_service','Full-Service Notice — Multi-Step',3499,0,1),
 (6,'notice_prepare_kit','Notice Prep Kit — You Serve It',0,0,1);

-- Job engine lookups
CREATE TABLE lu_job_kinds (
  id SMALLINT UNSIGNED PRIMARY KEY,
  slug VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(128) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lu_job_statuses (
  id TINYINT UNSIGNED PRIMARY KEY,
  slug VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(64) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO lu_job_kinds (id, slug, name) VALUES
 (1,'sequence_step','Execute Notice Sequence Step'),
 (2,'followup_reminder','Follow-Up Reminder'),
 (3,'rebuild_evidence','Rebuild Evidence Pack');

INSERT INTO lu_job_statuses (id, slug, name) VALUES
 (1,'pending','Pending'),(2,'running','Running'),
 (3,'done','Done'),(4,'failed','Failed'),(5,'cancelled','Cancelled');

-- Durable scheduled jobs (worker polls with SKIP LOCKED; safe multi-instance)
CREATE TABLE scheduled_jobs (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  kind_id SMALLINT UNSIGNED NOT NULL,
  status_id TINYINT UNSIGNED NOT NULL DEFAULT 1,
  letter_id BIGINT UNSIGNED NULL,
  run_at DATETIME(3) NOT NULL,
  payload_json JSON NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  last_error TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  completed_at DATETIME(3) NULL,
  FOREIGN KEY (kind_id) REFERENCES lu_job_kinds(id),
  FOREIGN KEY (status_id) REFERENCES lu_job_statuses(id),
  FOREIGN KEY (letter_id) REFERENCES letters(id),
  KEY idx_jobs_due (status_id, run_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Feature requests + donation intents from the free prepare-kit flow
CREATE TABLE feature_requests (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(255) NULL,
  state_code CHAR(2) NULL,
  context VARCHAR(64) NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  donation_intent_cents INT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

UPDATE lu_meta SET version = version + 1 WHERE id = 1;
