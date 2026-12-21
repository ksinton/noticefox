-- Attorney review of the cease-and-desist letter templates (Kim, 2026-12-21: "I had some
-- attorneys look it over and they gave a green light"). Removes the DRAFT banner from the
-- debt-collector stop letter (type 5), the CA/MA/TX pre-suit notices (types 6-8) and the
-- harassment stop-contact letter (type 9) in every state where they are offered.
-- Not covered here: lu_protective_orders rows (court information, not a letter template)
-- stay reviewed = 0 until Kim confirms those were reviewed too.

UPDATE lu_notice_rules SET reviewed = 1 WHERE notice_type_id IN (5, 6, 7, 8, 9);

UPDATE lu_meta SET version = version + 1;
