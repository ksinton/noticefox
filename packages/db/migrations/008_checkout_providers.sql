-- Checkout sessions, provider lookups, mock outbox.

CREATE TABLE lu_payment_providers (
  id TINYINT UNSIGNED PRIMARY KEY, slug VARCHAR(32) NOT NULL UNIQUE, name VARCHAR(64) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT INTO lu_payment_providers VALUES (1,'stripe','Stripe'),(2,'mock','Mock (test mode)'),(3,'free','No payment (free product)');

CREATE TABLE lu_mail_providers (
  id TINYINT UNSIGNED PRIMARY KEY, slug VARCHAR(32) NOT NULL UNIQUE, name VARCHAR(64) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT INTO lu_mail_providers VALUES (1,'lob','Lob'),(2,'mock','Mock (emailed to sender)');

CREATE TABLE lu_checkout_statuses (
  id TINYINT UNSIGNED PRIMARY KEY, slug VARCHAR(32) NOT NULL UNIQUE, name VARCHAR(64) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT INTO lu_checkout_statuses VALUES
 (1,'pending','Pending payment'),(2,'paid','Paid'),(3,'fulfilled','Fulfilled'),
 (4,'failed','Fulfillment failed'),(5,'expired','Expired'),(6,'fulfilling','Fulfilling');

-- One row per checkout attempt. draft_json holds the complete letter facts so
-- fulfillment needs nothing from the browser after payment.
CREATE TABLE checkout_sessions (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  ref VARCHAR(64) NOT NULL UNIQUE,              -- our id; also Stripe client_reference_id
  payment_provider_id TINYINT UNSIGNED NOT NULL,
  provider_session_ref VARCHAR(128) NULL,       -- Stripe cs_...
  provider_payment_ref VARCHAR(128) NULL,       -- Stripe pi_... (needed for refunds)
  status_id TINYINT UNSIGNED NOT NULL DEFAULT 1,
  product_id SMALLINT UNSIGNED NOT NULL,
  amount_cents INT UNSIGNED NOT NULL,           -- 0 for free kits
  email VARCHAR(255) NULL,                      -- known after payment (or entered for free kits)
  draft_json JSON NOT NULL,                     -- {kind:'invoice'|'landlord', facts:{...}}
  letter_id BIGINT UNSIGNED NULL,
  test_mode TINYINT(1) NOT NULL DEFAULT 0,
  error TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  paid_at DATETIME(3) NULL,
  fulfilled_at DATETIME(3) NULL,
  FOREIGN KEY (payment_provider_id) REFERENCES lu_payment_providers(id),
  FOREIGN KEY (status_id) REFERENCES lu_checkout_statuses(id),
  FOREIGN KEY (product_id) REFERENCES lu_products(id),
  FOREIGN KEY (letter_id) REFERENCES letters(id),
  KEY idx_checkout_status (status_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE letters
  ADD COLUMN mail_provider_id TINYINT UNSIGNED NULL,
  ADD COLUMN test_mode TINYINT(1) NOT NULL DEFAULT 0,
  ADD FOREIGN KEY (mail_provider_id) REFERENCES lu_mail_providers(id);

-- Where mock emails land (tests assert here; also lets you read them in phpMyAdmin/admin)
CREATE TABLE mock_outbox (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  to_email VARCHAR(255) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  html MEDIUMTEXT NOT NULL,
  attachments_json JSON NULL,                   -- [{filename, bytes}] (content not stored)
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ledger vocabulary for direct purchases (not packs) and donations
INSERT INTO lu_ledger_entry_types (id, slug, name, sign) VALUES
 (6,'payment','Payment Received',1),
 (7,'donation','Donation',1);

UPDATE lu_meta SET version = version + 1 WHERE id = 1;
