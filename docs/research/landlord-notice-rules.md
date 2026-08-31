# NoticeFox Compliance Library — Landlord Pay-or-Quit Rules (5 launch states)
*Researched Aug 30, 2026. Statutes verified via primary/secondary sources; attorney review recommended before launch. Implemented in migration 003 + landlordTemplate.ts.*

| State | Instrument | Days | Day counting | Lease can modify? | Service by mail? | Mode |
|---|---|---|---|---|---|---|
| TX | 3-Day Notice to Vacate (Pay or Vacate) | 3 | Calendar | **YES — shorter or longer** | Yes (regular/registered/certified RRR) | **We send** |
| FL | 3-Day Notice (statutory form) | 3 | **Excl. Sat/Sun/legal holidays** | No | Yes (mailing valid; +5-day practitioner buffer applied) | **We send** |
| CA | 3-Day Pay Rent or Quit | 3 | **Excl. wknd + judicial holidays** | No | **NO — CCP 1162: personal / substituted+mail / post+mail only** | Prepare & guide |
| NY | 14-Day Rent Demand | 14 | Calendar | No | **NO — RPAPL 735: personal / substituted / conspicuous + mail** | Prepare & guide |
| IL | 5-Day Notice | 5 | Calendar | No | Yes — certified/registered **with return receipt** (9-211); door posting alone invalid | **We send** |

Key content rules encoded in templates:
- FL: notice must be *substantially* in the § 83.56(3) statutory form (we render it near-verbatim, county included).
- CA: base rent ONLY (no fees), payee name + address + phone, payment days/hours + methods (CCP 1161.1). Template refuses to render without payee phone/hours.
- TX: lease-modified notice period supported (wizard should ask "does your lease set a notice period?").
- NY bonus product: RPL § 235-e(d) 5-day late-rent notice MUST be sent by certified mail — a notice we can fully send; good future SKU ahead of the 14-day demand.

Day-count engine: federal-holiday superset used where judicial/legal holidays apply — deadlines are always conservative (never earlier than the law allows).

Answers to open product questions:
1. Template for every state? Yes — the rules table is 51-row-ready; 5 verified now, remainder = research + admin rules editor + attorney review, no code.
2. Day options? TX lease can shorten/lengthen; landlords anywhere may voluntarily give more days; FL/CA counting excludes weekends/holidays (FL adds mail buffer).
3. Other notices to add next: NY 5-day certified late notice (sendable), friendly late-rent reminder (non-statutory, all 50 states, low risk), cure-or-quit (lease violation), month-to-month non-renewal/termination.

---

## FULL 51-JURISDICTION TABLE (added Aug 30, 2026 — agent-researched; ALL non-launch rows UNREVIEWED, attorney review required before enabling)

| State | Instrument | Days | Mode | Statute |
|---|---|---|---|---|
| AK | 7-Day Notice to Quit (Nonpayment) | 7 | We send | Alaska Stat. § 34.03.220(b); AS § 09.45.100(c) |
| AL | 7-Business-Day Notice to Pay or Quit | 7 (bus/jud) | Prepare-only | Ala. Code § 35-9A-421(b) |
| AR | 3-Day Notice to Quit (Unlawful Detainer) | 3 | Prepare-only | Ark. Code Ann. § 18-60-304(3) |
| AZ | 5-Day Notice to Pay or Quit | 5 | We send | Ariz. Rev. Stat. § 33-1368(B); § 33-1313(B) |
| CA | 3-Day Notice to Pay Rent or Quit | 3 (bus/jud) | Prepare-only | Cal. Civ. Proc. Code §§ 1161(2), 1161.1, 1162 |
| CO | 10-Day Demand for Payment or Possession | 10 | Prepare-only | Colo. Rev. Stat. § 13-40-104(1)(d); § 13-40-108 |
| CT | Notice to Quit Possession (3-Day) | 3 | Prepare-only · no cure | Conn. Gen. Stat. § 47a-23; grace § 47a-15a |
| DC | 30-Day Notice of Past Due Rent | 30 | We send | D.C. Code § 42-3505.01(a-1) |
| DE | 5-Day Demand for Rent | 5 | We send | 25 Del. C. § 5502; § 5113 |
| FL | 3-Day Notice (Demand for Payment or Possession) | 3 (bus/jud) | We send | Fla. Stat. § 83.56(3) |
| GA | 3-Business-Day Notice to Pay or Vacate | 3 (bus/jud) | Prepare-only | O.C.G.A. § 44-7-50 (HB 404, eff. 7/1/2024) |
| HI | 5-Business-Day Demand for Rent | 5 (bus/jud) | Prepare-only | Haw. Rev. Stat. § 521-68 |
| IA | 3-Day Notice of Nonpayment | 3 | We send | Iowa Code § 562A.27(2); § 562A.8; § 648.3 |
| ID | 3-Day Notice to Pay Rent or Quit | 3 | Prepare-only | Idaho Code § 6-303(2); § 6-304 |
| IL | 5-Day Notice (Demand for Rent) | 5 | We send | 735 ILCS 5/9-209; 5/9-211 |
| IN | 10-Day Notice to Pay Rent or Quit | 10 | Prepare-only | Ind. Code § 32-31-1-6; § 32-31-1-9 |
| KS | 3-Day Notice to Pay or Terminate | 3 | We send | Kan. Stat. Ann. § 58-2564(b) |
| KY | 7-Day Notice to Pay or Vacate | 7 | Prepare-only | Ky. Rev. Stat. § 383.660(2) (URLTA jurisdictions) |
| LA | 5-Day Notice to Vacate | 5 (bus/jud) | Prepare-only · no cure | La. Code Civ. Proc. art. 4701; art. 4703; art. 5059 |
| MA | 14-Day Notice to Quit | 14 | Prepare-only | Mass. Gen. Laws ch. 186, §§ 11, 12 |
| MD | 10-Day Notice of Intent to File (DC-CV-115) | 10 | Prepare-only | Md. Code, Real Prop. § 8-401(c) |
| ME | 7-Day Notice to Quit (Rent Arrears) | 7 | Prepare-only | 14 M.R.S. § 6002 |
| MI | 7-Day Demand for Possession (DC 100a) | 7 | We send | Mich. Comp. Laws § 600.5714(1)(a); § 600.5718 |
| MN | 14-Day Notice of Nonpayment (Pre-Eviction) | 14 | We send | Minn. Stat. § 504B.321, subd. 1a |
| MO | Demand for Rent (no waiting period) | 0 | We send | Mo. Rev. Stat. ch. 535 |
| MS | 3-Day Notice to Pay or Vacate | 3 | Prepare-only | Miss. Code Ann. § 89-8-13(5)(a) |
| MT | 3-Day Notice to Pay or Quit | 3 | We send | Mont. Code Ann. § 70-24-422(2); § 70-24-108 |
| NC | 10-Day Demand for Rent | 10 | Prepare-only | N.C. Gen. Stat. § 42-3 |
| ND | 3-Day Notice of Intention to Evict | 3 | Prepare-only · no cure | N.D.C.C. § 47-32-02; § 47-32-01(4) |
| NE | 7-Day Notice to Pay or Quit | 7 | We send | Neb. Rev. Stat. § 76-1431(2) |
| NH | Eviction Notice + Demand for Rent (7-Day) | 7 | Prepare-only | N.H. RSA 540:2-:5, 540:9 |
| NJ | No notice required (courtesy demand) | 0 | We send | N.J.S.A. 2A:18-61.1(a); 2A:18-61.2 |
| NM | 3-Day Notice of Nonpayment | 3 | We send | NMSA § 47-8-33(D); § 47-8-13(C) |
| NV | 7-Day Notice to Pay Rent or Quit | 7 (bus/jud) | Prepare-only | Nev. Rev. Stat. § 40.2512; § 40.280 |
| NY | 14-Day Rent Demand | 14 | Prepare-only | N.Y. RPAPL §§ 711(2), 735; RPL § 235-e(d) |
| OH | 3-Day Notice to Leave the Premises | 3 | We send | Ohio Rev. Code § 1923.04(A) |
| OK | 5-Day Notice to Pay Rent or Quit | 5 | Prepare-only | 41 Okla. Stat. § 131(B); § 111 |
| OR | 10-Day Notice of Termination for Nonpayment | 10 | We send | ORS 90.394 (HB 2001, 2023); ORS 90.155 |
| PA | 10-Day Notice to Quit (Nonpayment) | 10 | Prepare-only | 68 P.S. § 250.501(b) |
| RI | 5-Day Demand Notice for Nonpayment | 5 | We send | R.I. Gen. Laws § 34-18-35; form § 34-18-56(a) |
| SC | 5-Day Notice to Pay Rent | 5 | Prepare-only | S.C. Code Ann. § 27-40-710(B) |
| SD | 3-Day Notice to Quit | 3 | Prepare-only · no cure | SDCL §§ 21-16-1(4), 21-16-2 |
| TN | 14-Day Notice to Pay or Vacate | 14 | Prepare-only | Tenn. Code Ann. § 66-28-505(a)(2) |
| TX | 3-Day Notice to Vacate (Pay or Vacate) | 3 | We send | Tex. Prop. Code § 24.005 |
| UT | 3-Day Notice to Pay or Vacate | 3 (bus/jud) | We send | Utah Code § 78B-6-802(1)(c); § 78B-6-805 |
| VA | 14-Day Pay or Quit Notice | 14 | Prepare-only | Va. Code § 55.1-1245(F) (eff. 7/1/2026); § 55.1-1202 |
| VT | 14-Day Notice of Termination (Nonpayment) | 14 | Prepare-only | 9 V.S.A. § 4467(a) |
| WA | 14-Day Notice to Pay or Vacate | 14 | Prepare-only | RCW 59.12.030(3); 59.18.057; 59.12.040 |
| WI | 5-Day Notice to Pay Rent or Vacate | 5 | We send | Wis. Stat. § 704.17(2); § 704.21(1)(c) |
| WV | No notice required (courtesy demand) | 0 | We send | W. Va. Code § 55-3A-1 |
| WY | 3-Day Notice to Quit | 3 | Prepare-only · no cure | Wyo. Stat. §§ 1-21-1002, 1-21-1003 |

Key corrections vs. common public tables found during research: GA now 3 BUSINESS days (HB 404, eff. 7/1/2024, posted-on-door service); MD 10-day notice of intent (DC-CV-115) since 10/2021; OR 10-day/13-day scheme replaced 72/144 hours (HB 2001, 2023); VA jumped 5 → 14 days eff. 7/1/2026 (sunset 7/1/2027 — monitor); NE 7 days since 2019 (not 3); SD requires a 3-day notice (not "none"); AR civil track is 3 days (10 = criminal statute); OH has mandatory "seek legal assistance" language (omission = dismissal); WA/MN/DC have heavy mandatory content (legal-aid text, itemization, translations).
High-trap states for the wizard: NV (process-server-only since 2023), CT (state-marshal service + grace period), NH (two documents), IA (dual regular+certified mailing + second notice), WI (branches on lease length + prior notices), SC/PA/IN/TN/LA/NC (lease clauses can waive or replace notice).
