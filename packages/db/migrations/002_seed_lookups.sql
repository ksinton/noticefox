-- NoticeFox lookup seeds v1. IDs are stable and referenced from code via slugs.

INSERT INTO lu_meta (id, version) VALUES (1, 1);

INSERT INTO lu_states (id, code, name) VALUES
 (1,'AL','Alabama'),(2,'AK','Alaska'),(3,'AZ','Arizona'),(4,'AR','Arkansas'),
 (5,'CA','California'),(6,'CO','Colorado'),(7,'CT','Connecticut'),(8,'DE','Delaware'),
 (9,'FL','Florida'),(10,'GA','Georgia'),(11,'HI','Hawaii'),(12,'ID','Idaho'),
 (13,'IL','Illinois'),(14,'IN','Indiana'),(15,'IA','Iowa'),(16,'KS','Kansas'),
 (17,'KY','Kentucky'),(18,'LA','Louisiana'),(19,'ME','Maine'),(20,'MD','Maryland'),
 (21,'MA','Massachusetts'),(22,'MI','Michigan'),(23,'MN','Minnesota'),(24,'MS','Mississippi'),
 (25,'MO','Missouri'),(26,'MT','Montana'),(27,'NE','Nebraska'),(28,'NV','Nevada'),
 (29,'NH','New Hampshire'),(30,'NJ','New Jersey'),(31,'NM','New Mexico'),(32,'NY','New York'),
 (33,'NC','North Carolina'),(34,'ND','North Dakota'),(35,'OH','Ohio'),(36,'OK','Oklahoma'),
 (37,'OR','Oregon'),(38,'PA','Pennsylvania'),(39,'RI','Rhode Island'),(40,'SC','South Carolina'),
 (41,'SD','South Dakota'),(42,'TN','Tennessee'),(43,'TX','Texas'),(44,'UT','Utah'),
 (45,'VT','Vermont'),(46,'VA','Virginia'),(47,'WA','Washington'),(48,'WV','West Virginia'),
 (49,'WI','Wisconsin'),(50,'WY','Wyoming'),(51,'DC','District of Columbia');

INSERT INTO lu_notice_types (id, slug, name, active) VALUES
 (1,'demand_letter_invoice','Demand Letter — Unpaid Invoice',1),
 (2,'notice_to_vacate','Notice to Vacate',0),          -- v1.1
 (3,'late_rent','Late Rent / Pay or Quit',0),          -- v1.1
 (4,'security_deposit','Security Deposit Demand',0);   -- v1.1

INSERT INTO lu_service_methods (id, slug, name, we_can_perform) VALUES
 (1,'certified_mail','Certified Mail',1),
 (2,'certified_err','Certified Mail + Electronic Return Receipt',1),
 (3,'first_class','First-Class Mail',1),
 (4,'posting_and_mail','Posting + Mail (nail and mail)',0),
 (5,'personal_service','Personal Service Required',0);

INSERT INTO lu_letter_statuses (id, slug, name) VALUES
 (1,'draft','Draft'),(2,'previewed','Previewed'),(3,'queued','Queued'),
 (4,'printed','Printed'),(5,'in_transit','In Transit'),(6,'delivered','Delivered'),
 (7,'returned','Returned to Sender'),(8,'failed','Failed'),(9,'refunded','Refunded');

INSERT INTO lu_ledger_entry_types (id, slug, name, sign) VALUES
 (1,'pack_purchase','Credit Pack Purchase',1),
 (2,'letter_charge','Letter Charge',-1),
 (3,'refund','Refund',1),
 (4,'bonus_credit','Bonus Credit',1),
 (5,'adjustment','Manual Adjustment',1);

INSERT INTO lu_products (id, slug, name, price_cents, credit_cents, active) VALUES
 (1,'letter_certified','Certified Letter',1499,0,1),
 (2,'letter_evidence','Certified Letter + Evidence Pack',1999,0,1),
 (3,'letter_first_class','First-Class Follow-up',249,0,1),
 (4,'pack_50_earlybird','Early-Bird Credit Pack',5000,6500,1);

INSERT INTO lu_party_kinds (id, slug, name) VALUES
 (1,'sender','Sender'),(2,'recipient','Recipient');

INSERT INTO lu_evidence_kinds (id, slug, name) VALUES
 (1,'letter_pdf','Final Letter PDF'),(2,'tracking_pdf','Tracking History'),
 (3,'affidavit','Affidavit of Mailing'),(4,'pack','Complete Evidence Pack');

INSERT INTO lu_event_sources (id, slug, name) VALUES
 (1,'lob','Lob'),(2,'system','System'),(3,'admin','Admin');

INSERT INTO lu_admin_actions (id, slug, name, is_sensitive) VALUES
 (1,'refund','Refund Issued',1),
 (2,'credit','Credit Granted',1),
 (3,'redispatch','Letter Redispatched',0),
 (4,'cancel_letter','Letter Cancelled',0),
 (5,'rebuild_evidence','Evidence Pack Rebuilt',0),
 (6,'disable_user','User Disabled',1),
 (7,'enable_user','User Enabled',1),
 (8,'support_magic_link','Support Magic Link Sent',0),
 (9,'rule_edit','Compliance Rule Edited',1),
 (10,'template_edit','Template Edited',1),
 (11,'lookup_edit','Lookup Table Edited',1),
 (12,'promo_edit','Promo Code Changed',0),
 (13,'review_resolve','Review Item Resolved',0),
 (14,'admin_user_change','Admin User Changed',1);

INSERT INTO lu_review_reasons (id, slug, name) VALUES
 (1,'fdcpa_flag','Possible Third-Party Debt Collection'),
 (2,'content_flag','Content Screening Flag'),
 (3,'volume_flag','Unusual Volume'),
 (4,'user_report','User Report');

-- Demand letter (invoice) is not statute-bound: certified + electronic return
-- receipt everywhere, no minimum notice period. One rule row per state.
INSERT INTO lu_notice_rules (state_id, notice_type_id, service_method_id, min_notice_days, statute_cite, template_slug, notes)
SELECT s.id, 1, 2, 0, NULL, 'demand_invoice_v1',
       'General demand letter; certified mail w/ electronic return receipt recommended for proof.'
FROM lu_states s;
