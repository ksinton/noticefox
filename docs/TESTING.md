# Notice Fox — how to test what's built

Hand-test checklist for everything that works today, run on your Mac against the local
stack with fake ("mock") payments, mail and email. Nothing is charged and nothing is mailed.
Add a section here whenever a feature lands (see STATUS.md for what's built).

*Started 2026-12-20. Covers: setup, both wizards, previews, mock checkout, free kit,
Iowa two-step, refund on failure, automated tests.*

---

## 0. One-time setup

1. Open `.env` in the repo and make sure these lines are there (copy them from
   `.env.example` if missing). Without the last one the test inbox and Cypress don't work.

   ```
   PAYMENTS_PROVIDER=mock
   MAIL_PROVIDER=mock
   EMAIL_PROVIDER=mock
   ALLOW_TEST_MODE_COOKIE=true
   ```

2. In Terminal, from `~/src/noticefox`, with Docker Desktop running:

   ```bash
   docker compose up -d              # starts the database (MariaDB) and phpMyAdmin
   pnpm install                      # installs everything
   pnpm migrate                      # creates/updates the database tables
   npx playwright install chromium   # once: the PDF renderer
   pnpm dev                          # starts the site, admin and API; leave this window open
   ```

**Works if:** `pnpm dev` keeps running without red errors, and
http://localhost:4000/v1/health shows `"ok"` in the browser.

Handy pages while testing:

| What | Where |
|---|---|
| Website | http://localhost:3000 |
| API health | http://localhost:4000/v1/health |
| Test inbox (every email the app "sent") | http://localhost:4000/v1/mock/outbox |
| Open one test email | http://localhost:4000/v1/mock/outbox/ID (ID from the inbox list) |
| Database browser | http://localhost:8080 (phpMyAdmin, logs in by itself; database `noticefox`) |
| Admin console | http://localhost:3100 (placeholder only, nothing to test yet) |

Use a made-up email like `kim+test1@example.com` for each run so the inbox is easy to filter:
http://localhost:4000/v1/mock/outbox?to=kim%2Btest1%40example.com

---

## 1. Public pages

1. Open http://localhost:3000. Click through to **Get paid** (`/get-paid`), **Landlords**
   (`/landlords`) and **How it works** (`/how-it-works`).

**Works if:** every page loads, each landing page has a button into its own wizard, and
the "not a law firm / not legal advice" line shows on home, both landing pages and both wizards.

---

## 2. Invoice wizard (unpaid-invoice demand letter)

Start at http://localhost:3000/wizard/invoice/

| Step | Enter |
|---|---|
| Where does the other party live? | Texas |
| How much are you owed? | 1250, description "Website redesign, invoice 1042" |
| When was payment due? | any past date, e.g. 2026-07-15 |
| If they still don't pay | try "Mention small claims court": a second checkbox appears and Continue stays off until you tick it. Then switch back to "Just the demand for now". |
| One legal requirement | tick the first-party box (Continue stays off until you do) |

**Works if:**
- "Here's what we'll send." shows the letter type, Texas rules, how it's delivered, and two
  priced choices as radio buttons: **Certified Letter + Evidence $19.99** and
  **Certified Letter $14.99**.
- The step chips at the top let you jump back to any finished step, and ones you can't reach yet are faded.
- Browser Back goes to the previous step without losing what you typed.

Then click **Preview my letter**, fill the recipient (e.g. Acme Widgets LLC, 100 Congress Ave,
Austin, TX 78701), Continue, fill your own details the same way, and click **Render my preview**.

---

## 3. PDF preview and full-size viewer

Right after "Render my preview" (and the same in the landlord wizard):

**Works if:**
- A full-size viewer opens by itself showing the finished letter, with **no watermark**.
- **Download** in the viewer saves a PDF that opens and matches what you saw.
- The viewer closes with each of: the Close button, the Esc key, clicking the dark area
  outside it. Dragging inside the viewer and letting go outside does **not** close it.
- While it's open the page behind doesn't scroll.
- After closing, the page shows a small thumbnail with **Download PDF** and **View full size**;
  View full size reopens the viewer.
- Recipient and sender names/addresses in the PDF are what you typed.

---

## 4. Mock checkout through to receipt (invoice)

Continue from section 3: click the checkout/pay button.

1. You land on the API's fake payment page with a **TEST MODE — NO REAL CHARGE** tag and the
   price you picked. Enter your test email and click **Pay $19.99 (simulated)**
   (or $14.99).
2. You're sent back to http://localhost:3000/checkout/success.

**Works if:**
- The success page first says "Payment received — preparing your letter…" and within
  about 30 seconds changes to **"Done. It's on its way."**
- The test inbox for your email has two messages:
  - `[TEST MODE] Letter that would have been mailed: …` (stands in for Lob, carries the PDF)
  - `Your notice to Acme Widgets LLC is on its way` (the receipt)
- Optional, in phpMyAdmin: `checkout_sessions` has your row as fulfilled; `letters` has a new
  row; `ledger_entries` has a payment and a letter charge.

**Cancel path:** repeat, but click **Cancel** on the fake payment page. You should land on
`/checkout/cancel` and no new emails should arrive.

---

## 5. Landlord wizard, normal state (mailed by us)

Start at http://localhost:3000/wizard/landlord/ and pick **Texas**.

**Works if:** no "Heads up" warning appears; you can enter rent owed, the property address,
the tenant and your details; the plan screen "Here's what we'll prepare." offers paid mailing;
the preview opens as in section 3; the mock checkout and receipt work as in section 4.

Also try an unreviewed state such as **Ohio**: the preview should carry a **DRAFT** banner
(only TX, FL, CA, NY, IL are attorney-reviewed so far).

---

## 6. Free prep kit (states where we can't mail the notice)

Start at http://localhost:3000/wizard/landlord/ and pick **California**.

| Step | Enter |
|---|---|
| Rental state | California. A **"Heads up — California doesn't allow this notice to be mailed."** box appears explaining what you get, what you must do, and that it's free. |
| Rent owed | 1500, for "August 2026" |
| Property address | 2 Elm St, Los Angeles, 90001 |
| State-specific details | phone 555-010-0100, payment hours "Mon–Fri 9am–5pm" (California only) |
| Tenant / you | any names, a Los Angeles address |

Click **Preview my notice — free**, close the viewer, type your test email in the email box.

**A. No donation:** click **Email my free service kit**.
**Works if:** no payment page at all; you land on the success page and it reaches "on its way";
the test inbox has `Your California … — ready to serve` with the notice and the
how-to-serve / proof-of-service pages.

**B. With a donation:** repeat with a donation amount picked.
**Works if:** the button reads "Email my free kit + chip in $X", the fake payment page shows
only the donation amount, and after paying you get the same kit email.

Also try **New York**: it should behave the same way (prepare-only).

---

## 7. Iowa two-step full service with the "has the tenant paid?" check

This is the $34.99 service: we mail notice 1 now, and notice 2 only after the landlord confirms
rent is still unpaid. In real life the check comes 5 days later; here you fast-forward it.

1. Landlord wizard, pick **Iowa**. The first step should sell the full service ("All of it —
   $34.99, once") with an itemised list. Finish the wizard, click
   **Start full service — $34.99**, pay on the fake page.
   **Works if:** success page reaches "on its way"; within about a minute the inbox has
   `Full service started for …` and a `Letter that would have been mailed` email (notice 1).
2. Fast-forward the check. In phpMyAdmin open database `noticefox`, **SQL** tab, run:
   ```sql
   UPDATE scheduled_jobs SET run_at = NOW() WHERE kind_id = 4 AND status_id = 1;
   ```
   Within a minute the inbox gets **"Has … paid? We need your OK before the …"** with two buttons.
3. Open that email (outbox link with its ID) and click **Still unpaid — send it**.
   **Works if:** the `/confirm` page says "Got it — the final notice will go out as scheduled." Clicking the same button again
   doesn't break anything.
4. Fast-forward notice 2:
   ```sql
   UPDATE scheduled_jobs SET run_at = NOW() WHERE kind_id = 1 AND status_id = 1;
   ```
   **Works if:** within a minute an owner alert `[NoticeFox alert] Manual step needed for
   letter #…` lands in the inbox for the owner address (`OWNER_ALERT_EMAIL`, defaults to
   Kim's Gmail; it's a mock email, check the inbox without the `?to=` filter). Notice 2 is **not**
   mailed, because Iowa's second template is still waiting on attorney review.

**Stop path:** run a second Iowa order, fast-forward step 2, and click **They paid — stop everything**
instead. The confirm page should say "Stopped. Nothing more will be sent." and the
step-4 SQL should then produce no new email.

---

## 8. Refund when something breaks after payment

Checks that if we take money and then fail, the customer is refunded and you're alerted.
It works by breaking the PDF renderer on purpose.

1. Go through the invoice wizard to the fake payment page, but **don't pay yet**.
2. Stop `pnpm dev` (Ctrl+C). Add this line to `.env`:
   `CHROMIUM_PATH=/nope/not-a-browser`
   then start `pnpm dev` again.
3. Back on the fake payment page, click **Pay**.

**Works if:**
- The success page says **"Something went wrong."** and that you haven't been charged and it's been refunded.
- The inbox has `[NoticeFox alert] Fulfilment failed for …` with `refund: mock_re_…` (not "none").
- In phpMyAdmin, the `letters` row for it is in the refunded status and `ledger_entries` has a refund row.

4. **Clean up:** remove the `CHROMIUM_PATH` line from `.env` and restart `pnpm dev`.

---

## 9. Required "no legal advice" checkbox (every order)

Added Dec 20 2026. Run `pnpm migrate` first (applies `009_upl_acknowledgment.sql`).

1. Go through the invoice wizard to the **Preview** screen (sections 2–3).
2. Look below the letter: there is a box reading "I understand NoticeFox is not a law firm,
   does not give legal advice, and only provides templates and sends mail."
3. **Works if:** the "Send it certified" button is greyed out and does nothing until you
   tick the box, and works once you do.
4. Do the same in the landlord wizard, both a mailed state (TX) and a free-kit state (CA):
   the button stays greyed out until the box is ticked.
5. Finish one mock checkout (section 4). In phpMyAdmin (http://localhost:8080), open the
   `noticefox` database and run:
   `SELECT id, upl_ack_at, upl_ack_version_id FROM letters ORDER BY id DESC LIMIT 1;`
   **Works if:** `upl_ack_at` shows the time you ticked through checkout and
   `upl_ack_version_id` is `1`. The table `lu_disclaimer_versions` row 1 holds the exact wording.
6. The receipt email in the test inbox ends with the same wording.

---

## 10. Debt-collector stop letter

Added Dec 20 2026. Run `pnpm migrate` first (applies `010_stop_collector_letter.sql`).

1. Open http://localhost:3000/stop-contact/. **Works if:** you see four choices, including
   "Collection calls, and I don't know who's calling". Click that one. **Works if:** a free
   page shows what to say on the call, explains the written notice they must mail, says the
   Do Not Call Registry doesn't cover debt collectors, and its button opens the letter wizard.
2. Click **A debt collector**. On the first step, **Continue** stays greyed out until you
   tick "A debt collector is contacting me about a debt they say I owe…".
3. Fill in a collection agency and address, then an account number such as `AR-99812`,
   then your own details, and click **Preview my letter — free**. (The account number is
   optional: leave it blank once and the letter says "any debt you have contacted me about"
   instead.)
4. **Works if:** the letter preview opens. It cites 15 U.S.C. § 1692c(c), names the account
   number, says it is not an acknowledgment of the debt, has **no** DRAFT banner (attorney
   review done, migration 015), and fits on one page.
5. Go back and change the account number to `call the police`, then preview again.
   **Works if:** you get a red message saying letters can't mention police, criminal
   charges, immigration or exposing someone.
6. Put the real number back, preview, tick the legal checkbox, and click
   **Send it certified — $14.99**. Pay on the mock page.
7. **Works if:** the success page says it's on its way, and the test inbox
   (http://localhost:4000/v1/mock/outbox?to=your-email) has the "would have been mailed"
   copy and a receipt whose "What happens next" talks about keeping a record of any further
   contact, not about small claims.
8. Optional, in phpMyAdmin:
   `SELECT notice_type_id, product_id, fdcpa_attested_at, attestations_json FROM letters ORDER BY id DESC LIMIT 1;`
   **Works if:** `notice_type_id` 5, `product_id` 7, `fdcpa_attested_at` empty (this is not a
   first-party business letter) and `attestations_json` filled in (encrypted).

---

## 11. Pre-suit notices (California, Massachusetts, Texas)

Added Dec 20 2026. Run `pnpm migrate` first (applies `011_presuit_notices.sql`).

1. Open http://localhost:3000/stop-contact/ and click **A business that wronged me**.
2. Pick **Massachusetts — Chapter 93A**. Fill in a business in MA, a date you dealt with the
   business (the hint under it gives examples: buying, visiting, signing up, calling; for CA
   and TX it adds that those laws cover buying or trying to buy),
   what happened (at least a sentence), how it affected you, what you want, and an amount.
   **Works if:** on "Your ask", **Continue** stays greyed out until you enter an amount (MA
   requires one).
3. Fill in your details and tick "The facts in this notice are true…". Preview.
   **Works if:** the notice cites Chapter 93A, has headings for the act, the injury and what
   you're asking for, shows your amount, says 30 days "from the mailing or delivery", and has
   no DRAFT banner.
4. Tick the legal checkbox and pay **$29.99** on the mock page.
   **Works if:** the receipt in the test inbox says the business has 30 days and names the
   date we'll email you (today + 35 days: 30 days plus 5 for delivery).
5. Repeat with **Texas**: the "Your ask" step asks for economic damages (required), mental
   anguish and expenses; the notice shows a table with a total and says 60 days.
6. Repeat with **California**: on the business step, a non-California address shows a red
   warning and you can't continue until the address is in CA and you tick the address
   confirmation. The notice cites § 1782(a) and § 1770 and demands the business correct,
   repair, replace or otherwise fix the problem.
7. Typing "I'll call the police" into "What the business did" and previewing gives the red
   "Letters can't mention police…" message.
8. Reminder email, optional: in phpMyAdmin run
   `UPDATE scheduled_jobs SET run_at = NOW() WHERE kind_id = 2 AND status_id = 1;`
   and wait about a minute with `pnpm dev` running. **Works if:** the test inbox gets
   "The 30-day period for your notice to … should be over".

---

## 12. Admin sign-in and the return-address setting

Added Dec 20 2026. Run `pnpm install` (adds the QR-code library) and `pnpm migrate`
(applies `012_admin_login_settings.sql`). You need an authenticator app on your phone
(Google Authenticator, 1Password, Authy…).

1. Make yourself an admin (one time; use your own email):
   `pnpm --filter @noticefox/api admin:create you@example.com "Your Name"`
2. Open http://localhost:3100, enter that email and click **Email me a sign-in link**.
   With mock email, the link is in the test inbox:
   http://localhost:4000/v1/mock/outbox?to=you@example.com
3. Open the link. **Works if:** first time, you see a QR code and a key. Scan it with
   your authenticator app and enter the 6-digit code. A wrong code shows a red message;
   the right one signs you in.
4. Click **Settings: return address**. **Works if:** it says "Not set yet". Enter the
   Notice Fox mailing address and a reason, and save. **Works if:** "Saved…" appears, the
   address is still there after a reload, and the test inbox for the owner alert email
   (OWNER_ALERT_EMAIL in `.env`) has "Return address changed".
5. Open the sign-in link a second time. **Works if:** it says the link has expired or was
   already used.
6. Sign out, then open http://localhost:4000/v1/admin/settings/return-address in the
   browser. **Works if:** it answers "Please sign in." (401).
7. Optional, in phpMyAdmin: `SELECT * FROM admin_audit;` shows the sign-in, the
   authenticator enrolment and the setting change with your reason.

---

## 13. Harassment stop-contact letter

Added Dec 20 2026. Run `pnpm migrate` (applies `013_stop_personal_letter.sql`). Do section 12
first: this letter is mailed from the Notice Fox return address, so it is switched off until
that address is saved in admin Settings.

1. Open http://localhost:3000/stop-contact/ and click **Harassment or threats**.
   **Works if:** you land on `/wizard/stop-harassment/` with step chips Safety, Them,
   Contact, You, Checks.
2. Safety: answer **Yes** to "Have they threatened to hurt you…". **Works if:** a warning
   with the National Domestic Violence Hotline (1-800-799-7233, text START to 88788)
   appears, and the button reads "I understand, continue" (it never blocks you). A green line under it reminds them a written request often makes
   the contact stop and helps with a protective order.
3. Them: enter a made-up person and address. Contact: pick a relationship and at least
   one way they contact you. You: enter your own name and address.
4. Checks: **Works if:** you can't continue until all four boxes and the misuse-warning
   box are ticked, and the misuse warning says Notice Fox keeps a record of the sender.
5. Preview. **Works if:** the letter shows the other person's name and address, the date,
   "stop all contact with me", the ways of contact you picked, "Do not reply", your
   name as signature, no DRAFT box, and **nowhere your
   address**. Untick "Include: If you contact me again…" on the Contact step and preview
   again: that sentence is gone.
6. Tick the legal box, pay on the mock page. **Works if:** "on its way" appears and the
   receipt in the test inbox has the safety next steps and the hotline number.
7. One letter per person: go back through the wizard with the **same** recipient and
   your same details and try to pay. **Works if:** a message says you've already sent
   this person a stop-contact letter, and no payment page opens.
8. Different sender, same recipient: change only your name and send. **Works if:** it
   goes through, and in phpMyAdmin `SELECT * FROM review_queue ORDER BY id DESC LIMIT 1;`
   shows that letter with reason 5 (repeat recipient).
9. Threat in a name: put "Jordan or else" as their name and preview. **Works if:** you see
   "Letters can't contain threats…" and no preview.
10. Optional: delete the return address row
    (`DELETE FROM app_settings WHERE setting_key = 'return_address';`), try to pay, and
    you should see "temporarily unavailable". Save it again in admin Settings afterwards.

---

## 14. Free protective order kit

Added Dec 21 2026. Run `pnpm migrate` (applies `014_protective_order_kit.sql`). Nothing in
this kit is saved, so there's no payment and nothing to look up in the database afterwards.

1. Open http://localhost:3000/stop-contact/ and click **free protective order kit** under the
   choices. **Works if:** you land on `/protective-order-kit/` with the hotline box and a
   **Leave this site** button, and **Download my kit** is greyed out.
2. Pick **California** and **A neighbor**. **Works if:** "Civil Harassment Restraining
   Order" appears, marked "Usual order for this", with links to the court's forms and guide.
   Try **Massachusetts** + neighbor (c. 258E harassment order) and **Texas** + a partner
   (family or dating violence order, plus the stalking order marked "May also apply").
3. Pick **Colorado**. **Works if:** a note says we have court details for CA, MA and TX so far.
4. Back to California. Add two incidents with dates, a way of contact and what happened,
   tick "I already sent them a written request…" and give a mailed date between the two.
5. Click **Download my kit**. **Works if:** a PDF downloads with: the order details and court
   links; a chronology in date order with your letter between the two incidents and blank
   rows below; a police-report statement; the hotline; and the DRAFT box (court details
   haven't had attorney review yet).
6. Click **Leave this site**. **Works if:** the page jumps to a Google weather search and
   the browser's Back button doesn't return to the kit.
7. On the harassment letter's safety step, answer Yes to a question. **Works if:** the
   warning now links to the free kit.

---

## 15. Attorney letters page and waitlist

Added Dec 21 2026. Also run `pnpm migrate` (applies `015_cd_templates_reviewed.sql`, which
removes the DRAFT banner from the new letters; restart `pnpm dev` or wait a minute for it
to show).

1. Open http://localhost:3000/stop-contact/ and click **Where to get help** at the bottom.
   **Works if:** `/attorney-letters/` lists the matters that need a lawyer (copyright,
   trademark, defamation, non-compete, cases in court, criminal/immigration/family).
2. Enter an email, a state and a kind of letter, and click **Join the waitlist**.
   **Works if:** "You're on the list" appears.
3. In phpMyAdmin: `SELECT email, state_code, context, message FROM feature_requests ORDER BY id DESC LIMIT 1;`
   **Works if:** context is `attorney_waitlist` and message is like `matter: trademark`.

---

## 16. Automated tests

With the database running (`docker compose up -d`):

```bash
pnpm typecheck    # checks every app compiles; should end with no errors
pnpm test         # unit tests (Vitest); should end with all tests passed
```

With `pnpm dev` running in another Terminal window:

```bash
pnpm --filter @noticefox/web test:e2e   # browser tests (Cypress), headless
```

**Works if:** all seven Cypress specs pass: `checkout-mock.cy.ts` (sections 2–4 automatically),
`landlord-kit.cy.ts` (section 6A), `stop-collector.cy.ts` (section 10, incl. the
unknown-caller page), `presuit.cy.ts` (section 11, Massachusetts), `stop-personal.cy.ts`
(section 13; needs the return address from section 12 saved first) and `protective-kit.cy.ts`
(section 14) and `attorney-waitlist.cy.ts` (section 15). The letter specs also check that checkout stays disabled until
the legal checkbox (section 9) is ticked. To watch them drive a browser, use
`pnpm --filter @noticefox/web test:e2e:open` instead.

---

## Not testable yet

Customer login and dashboard, admin console, real Stripe/Lob/Resend, USPS tracking and
evidence packs, credit packs, MCP, SMS. See STATUS.md.
