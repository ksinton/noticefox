-- NoticeFox schema v1 · MariaDB 11 · InnoDB · utf8mb4
-- Conventions: BIGINT UNSIGNED PKs; money in INT cents; NO ENUMs — every
-- categorical value is a numeric FK to a lu_* table; DATETIME(3) UTC.

SET NAMES utf8mb4;

-- ============================== LOOKUPS ==============================

CREATE TABLE lu_meta (
  id TINYINT UNSIGNED PRIMARY KEY DEFAULT 1,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT lu_meta_single CHECK (id = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lu_states (
  id SMALLINT UNSIGNED PRIMARY KEY,
  code CHAR(2) NOT NULL UNIQUE,
  name VARCHAR(64) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lu_notice_types (
  id SMALLINT UNSIGNED PRIMARY KEY,
  slug VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(128) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lu_service_methods (
  id SMALLINT UNSIGNED PRIMARY KEY,
  slug VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(128) NOT NULL,
  we_can_perform TINYINT(1) NOT NULL DEFAULT 1  -- 0 = advise-only (e.g. personal service)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lu_letter_statuses (
  id SMALLINT UNSIGNED PRIMARY KEY,
  slug VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(128) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lu_ledger_entry_types (
  id SMALLINT UNSIGNED PRIMARY KEY,
  slug VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(128) NOT NULL,
  sign TINYINT NOT NULL  -- +1 credit to balance, -1 debit
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lu_products (
  id SMALLINT UNSIGNED PRIMARY KEY,
  slug VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(128) NOT NULL,
  price_cents INT UNSIGNED NOT NULL,
  credit_cents INT UNSIGNED NOT NULL DEFAULT 0,  -- for packs: credit granted
  active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lu_party_kinds (
  id TINYINT UNSIGNED PRIMARY KEY,
  slug VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(64) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lu_evidence_kinds (
  id TINYINT UNSIGNED PRIMARY KEY,
  slug VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(64) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lu_event_sources (
  id TINYINT UNSIGNED PRIMARY KEY,
  slug VARCHAR(32) NOT NULL UNIQUE,
  name VARCHAR(64) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lu_admin_actions (
  id SMALLINT UNSIGNED PRIMARY KEY,
  slug VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(128) NOT NULL,
  is_sensitive TINYINT(1) NOT NULL DEFAULT 0  -- 1 = triggers owner email alert
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE lu_review_reasons (
  id SMALLINT UNSIGNED PRIMARY KEY,
  slug VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(128) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The compliance library: the moat, in a table.
CREATE TABLE lu_notice_rules (
  id INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  state_id SMALLINT UNSIGNED NOT NULL,
  notice_type_id SMALLINT UNSIGNED NOT NULL,
  service_method_id SMALLINT UNSIGNED NOT NULL,  -- recommended method we perform
  min_notice_days SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  statute_cite VARCHAR(255) NULL,
  template_slug VARCHAR(64) NOT NULL,
  notes VARCHAR(512) NULL,
  UNIQUE KEY uq_rule (state_id, notice_type_id),
  FOREIGN KEY (state_id) REFERENCES lu_states(id),
  FOREIGN KEY (notice_type_id) REFERENCES lu_notice_types(id),
  FOREIGN KEY (service_method_id) REFERENCES lu_service_methods(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================== CORE ==============================

CREATE TABLE users (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL UNIQUE,
  name VARCHAR(128) NULL,
  phone VARCHAR(32) NULL,
  phone_consent_at DATETIME(3) NULL,
  disabled_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sessions (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (user_id) REFERENCES users(id),
  KEY idx_sessions_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE magic_links (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME(3) NOT NULL,
  used_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE api_keys (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  key_hash CHAR(64) NOT NULL UNIQUE,
  label VARCHAR(128) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  revoked_at DATETIME(3) NULL,
  FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admin_users (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  email VARCHAR(255) NOT NULL UNIQUE,
  name VARCHAR(128) NOT NULL,
  totp_secret VARBINARY(255) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  revoked_at DATETIME(3) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admin_sessions (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  admin_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (admin_id) REFERENCES admin_users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admin_audit (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  admin_id BIGINT UNSIGNED NOT NULL,
  action_id SMALLINT UNSIGNED NOT NULL,
  entity VARCHAR(64) NOT NULL,
  entity_id BIGINT UNSIGNED NULL,
  reason TEXT NOT NULL,
  payload_json JSON NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (admin_id) REFERENCES admin_users(id),
  FOREIGN KEY (action_id) REFERENCES lu_admin_actions(id),
  KEY idx_audit_entity (entity, entity_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE parties (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  kind_id TINYINT UNSIGNED NOT NULL,
  name VARBINARY(512) NOT NULL,          -- AES-256-GCM encrypted
  addr_line1 VARBINARY(512) NOT NULL,    -- encrypted
  addr_line2 VARBINARY(512) NULL,        -- encrypted
  city VARCHAR(128) NOT NULL,
  state_id SMALLINT UNSIGNED NOT NULL,
  zip VARCHAR(16) NOT NULL,
  email VARBINARY(512) NULL,             -- encrypted
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (kind_id) REFERENCES lu_party_kinds(id),
  FOREIGN KEY (state_id) REFERENCES lu_states(id),
  KEY idx_parties_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ledger_entries (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  entry_type_id SMALLINT UNSIGNED NOT NULL,
  amount_cents INT NOT NULL,             -- signed
  balance_after_cents INT NOT NULL,
  product_id SMALLINT UNSIGNED NULL,
  letter_id BIGINT UNSIGNED NULL,
  stripe_ref VARCHAR(128) NULL UNIQUE,   -- idempotency for webhooks/refunds
  admin_id BIGINT UNSIGNED NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (entry_type_id) REFERENCES lu_ledger_entry_types(id),
  FOREIGN KEY (product_id) REFERENCES lu_products(id),
  FOREIGN KEY (admin_id) REFERENCES admin_users(id),
  KEY idx_ledger_user (user_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE letters (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  notice_type_id SMALLINT UNSIGNED NOT NULL,
  state_id SMALLINT UNSIGNED NOT NULL,
  service_method_id SMALLINT UNSIGNED NOT NULL,
  status_id SMALLINT UNSIGNED NOT NULL,
  product_id SMALLINT UNSIGNED NOT NULL,
  recipient_party_id BIGINT UNSIGNED NOT NULL,
  sender_party_id BIGINT UNSIGNED NOT NULL,
  facts_json JSON NOT NULL,              -- values encrypted app-side before insert
  body_sha256 CHAR(64) NULL,
  lob_id VARCHAR(64) NULL,
  tracking_number VARCHAR(64) NULL,
  fdcpa_attested_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  sent_at DATETIME(3) NULL,
  delivered_at DATETIME(3) NULL,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (notice_type_id) REFERENCES lu_notice_types(id),
  FOREIGN KEY (state_id) REFERENCES lu_states(id),
  FOREIGN KEY (service_method_id) REFERENCES lu_service_methods(id),
  FOREIGN KEY (status_id) REFERENCES lu_letter_statuses(id),
  FOREIGN KEY (product_id) REFERENCES lu_products(id),
  FOREIGN KEY (recipient_party_id) REFERENCES parties(id),
  FOREIGN KEY (sender_party_id) REFERENCES parties(id),
  KEY idx_letters_user (user_id, id),
  KEY idx_letters_status (status_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE ledger_entries ADD CONSTRAINT fk_ledger_letter
  FOREIGN KEY (letter_id) REFERENCES letters(id);

CREATE TABLE letter_events (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  letter_id BIGINT UNSIGNED NOT NULL,
  status_id SMALLINT UNSIGNED NOT NULL,
  source_id TINYINT UNSIGNED NOT NULL,
  payload_json JSON NULL,
  occurred_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (letter_id) REFERENCES letters(id),
  FOREIGN KEY (status_id) REFERENCES lu_letter_statuses(id),
  FOREIGN KEY (source_id) REFERENCES lu_event_sources(id),
  KEY idx_events_letter (letter_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE evidence_files (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  letter_id BIGINT UNSIGNED NOT NULL,
  kind_id TINYINT UNSIGNED NOT NULL,
  object_key VARCHAR(255) NOT NULL,
  sha256 CHAR(64) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (letter_id) REFERENCES letters(id),
  FOREIGN KEY (kind_id) REFERENCES lu_evidence_kinds(id),
  KEY idx_evidence_letter (letter_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE review_queue (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  letter_id BIGINT UNSIGNED NOT NULL,
  reason_id SMALLINT UNSIGNED NOT NULL,
  resolved_by_admin_id BIGINT UNSIGNED NULL,
  resolved_at DATETIME(3) NULL,
  approved TINYINT(1) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (letter_id) REFERENCES letters(id),
  FOREIGN KEY (reason_id) REFERENCES lu_review_reasons(id),
  FOREIGN KEY (resolved_by_admin_id) REFERENCES admin_users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE promo_codes (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  code VARCHAR(64) NOT NULL UNIQUE,
  description VARCHAR(255) NOT NULL DEFAULT '',
  bonus_cents INT UNSIGNED NOT NULL DEFAULT 0,
  max_uses INT UNSIGNED NULL,
  uses INT UNSIGNED NOT NULL DEFAULT 0,
  expires_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE webhook_failures (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  source_id TINYINT UNSIGNED NOT NULL,
  payload_json JSON NOT NULL,
  error TEXT NOT NULL,
  retried_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (source_id) REFERENCES lu_event_sources(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
