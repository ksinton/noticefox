-- Admin login (magic link + authenticator-app code, ARCHITECTURE.md §11/§14) and
-- the app_settings table behind the admin Settings screen (§18.4: Notice Fox's
-- return address for harassment letters lives here, never in the repo).

CREATE TABLE admin_magic_links (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  admin_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME(3) NOT NULL,
  used_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (admin_id) REFERENCES admin_users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Second step of login: the magic link opens a challenge; the authenticator code
-- closes it. First login enrols the authenticator (pending secret lives here).
CREATE TABLE admin_login_challenges (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  admin_id BIGINT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  pending_totp_secret VARBINARY(255) NULL,      -- encrypted; only during first enrolment
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  expires_at DATETIME(3) NOT NULL,
  completed_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (admin_id) REFERENCES admin_users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE admin_users
  ADD COLUMN totp_last_step BIGINT UNSIGNED NULL,   -- last accepted 30-s step: a code can't be replayed
  ADD COLUMN failed_logins SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  ADD COLUMN locked_until DATETIME(3) NULL;

ALTER TABLE admin_sessions
  ADD COLUMN revoked_at DATETIME(3) NULL;

CREATE TABLE app_settings (
  setting_key VARCHAR(64) PRIMARY KEY,
  value_json JSON NOT NULL,
  updated_by_admin_id BIGINT UNSIGNED NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  FOREIGN KEY (updated_by_admin_id) REFERENCES admin_users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO lu_admin_actions (id, slug, name, is_sensitive) VALUES
 (20, 'admin_login', 'Admin Signed In', 0),
 (21, 'setting_change', 'Setting Changed', 1),
 (22, 'admin_totp_enrolled', 'Authenticator App Enrolled', 1);

UPDATE lu_meta SET version = version + 1;
