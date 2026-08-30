-- Attorney-review gate: only reviewed rules are offered for real letters.
-- Launch-5 (TX FL CA NY IL) were researched first and go to counsel first.
ALTER TABLE lu_notice_rules ADD COLUMN reviewed TINYINT(1) NOT NULL DEFAULT 0;
UPDATE lu_notice_rules SET reviewed = 1
 WHERE notice_type_id = 3 AND state_id IN (43, 9, 5, 32, 13);
UPDATE lu_notice_rules SET reviewed = 1 WHERE notice_type_id = 1;  -- demand letters (non-statutory)
UPDATE lu_meta SET version = version + 1 WHERE id = 1;
