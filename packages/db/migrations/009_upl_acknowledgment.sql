-- Required "no legal advice" acknowledgment on every order (Kim, Dec 20 2026;
-- docs/ARCHITECTURE.md §18.2). Each order stores when the customer ticked the box
-- and which wording they saw. Old rows stay NULL (they predate the checkbox).
-- Also prepares per-type attestations for the stop-contact letters: the consumer
-- stop letter and the harassment letter are not first-party debt demands, so
-- fdcpa_attested_at can no longer be NOT NULL for every letter.

CREATE TABLE lu_disclaimer_versions (
  id SMALLINT UNSIGNED PRIMARY KEY,
  slug VARCHAR(64) NOT NULL UNIQUE,
  body TEXT NOT NULL,                 -- exact wording shown next to the checkbox
  introduced_at DATE NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Must match UPL_ACK_TEXT / UPL_ACK_VERSION in packages/shared/src/disclaimer.ts.
INSERT INTO lu_disclaimer_versions (id, slug, body, introduced_at) VALUES
 (1, 'upl_ack_v1', 'I understand NoticeFox is not a law firm, does not give legal advice, and only provides templates and sends mail.', '2026-12-20');

ALTER TABLE checkout_sessions
  ADD COLUMN upl_ack_at DATETIME(3) NULL,
  ADD COLUMN upl_ack_version_id SMALLINT UNSIGNED NULL,
  ADD CONSTRAINT fk_checkout_upl_ack FOREIGN KEY (upl_ack_version_id) REFERENCES lu_disclaimer_versions(id);

ALTER TABLE letters
  ADD COLUMN upl_ack_at DATETIME(3) NULL,
  ADD COLUMN upl_ack_version_id SMALLINT UNSIGNED NULL,
  ADD COLUMN attestations_json JSON NULL,          -- [{kind, at}], values encrypted app-side like facts_json
  MODIFY COLUMN fdcpa_attested_at DATETIME(3) NULL,
  ADD CONSTRAINT fk_letters_upl_ack FOREIGN KEY (upl_ack_version_id) REFERENCES lu_disclaimer_versions(id);

UPDATE lu_meta SET version = version + 1;
