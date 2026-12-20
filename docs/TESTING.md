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

## 9. Automated tests

With the database running (`docker compose up -d`):

```bash
pnpm typecheck    # checks every app compiles; should end with no errors
pnpm test         # unit tests (Vitest); should end with all tests passed
```

With `pnpm dev` running in another Terminal window:

```bash
pnpm --filter @noticefox/web test:e2e   # browser tests (Cypress), headless
```

**Works if:** both Cypress specs pass: `checkout-mock.cy.ts` (sections 2–4 automatically)
and `landlord-kit.cy.ts` (section 6A). To watch them drive a browser, use
`pnpm --filter @noticefox/web test:e2e:open` instead.

---

## Not testable yet

Customer login and dashboard, admin console, real Stripe/Lob/Resend, USPS tracking and
evidence packs, credit packs, MCP, SMS. See STATUS.md.
