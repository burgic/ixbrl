# CT600 Corporation Tax Filing — Build Spec

## Overview

Extend the existing iXBRL accounts generator to support HMRC Corporation Tax filing. The iXBRL accounts (Layer 1) are already built. This spec covers:

- CT600 form XML generation
- Tax computation iXBRL generation
- Submission package assembly
- Government Gateway submission to HMRC

## Architecture

```
Existing:
  src/types/filing.ts          → company details, period, figures
  src/generator/ixbrl.ts       → iXBRL accounts (Layer 1) ✓ DONE
  src/submission/govtalk.ts    → CH gateway ✓ DONE

New:
  src/ct600/
  ├── types.ts                 → CT600 form data model
  ├── tax-computation.ts       → accounting profit → taxable profit logic
  ├── ct600-xml.ts             → CT600 XML generator (HMRC schema)
  ├── computation-ixbrl.ts     → tax computation iXBRL (HMRC DPL taxonomy)
  └── package.ts               → bundles CT600 XML + computation + accounts
  src/submission/
  └── hmrc-gateway.ts          → Government Gateway auth + Transaction Engine
```

## Sources and references

| What | Where |
|------|-------|
| CT600 XML API docs | https://developer.service.hmrc.gov.uk/api-documentation/docs/api/xml/Corporation%20Tax%20Online |
| HMRC software developer guidance | https://www.gov.uk/government/collections/corporation-tax-online-filing-for-software-developers |
| CT600 form guide (box-by-box) | https://www.gov.uk/government/publications/corporation-tax-company-tax-return-ct600 |
| HMRC CT600 XML schema | Published on HMRC developer hub — download the CT600 schema package |
| HMRC DPL taxonomy (tax computation iXBRL) | Published by HMRC — "Detailed Profit and Loss" taxonomy for computations |
| Government Gateway Transaction Engine | HMRC developer hub — XML submission protocol |
| Local Test Service (LTS) | Downloadable offline validator from HMRC developer hub |
| Third Party Validation Service (TPVS) | Online test submission endpoint |
| Corporation Tax rates | https://www.gov.uk/corporation-tax-rates |

## CT600 form — key boxes for micro-entity

For a micro-entity with no/low turnover, the CT600 is sparse. Most boxes are nil.
The full CT600 has ~950 boxes; a simple return touches ~30-40.

### Company information (boxes 1-30)
- Box 1: Company name
- Box 2: Company registration number
- Box 3: Tax reference (UTR — 10-digit Unique Taxpayer Reference)
- Box 4: Type of return (original / amended)
- Box 30: Period start date
- Box 35: Period end date

### Turnover and income
- Box 145: Turnover (total from trade — nil for non-trading company)
- Box 155: Trading profits (nil if loss-making or non-trading)
- Box 160: Trading losses brought forward (from prior periods)
- Box 165: Net trading profits (after loss offset)
- Box 172: Income from non-trading loan relationships (interest income)
- Box 190: Total profits before deductions and reliefs

### Deductions and reliefs
- Box 235: Profits chargeable to Corporation Tax
- Box 340: Qualifying charitable donations

### Tax calculation
- Box 430: Corporation Tax chargeable
- Box 440: Tax payable / repayable
- Box 470: Tax outstanding (or overpaid)
- Box 510: Tax already paid

### Supplementary pages
For a simple micro-entity, typically NO supplementary pages needed.

### Losses
- Box 780: Losses carried forward to next period
- Box 275: Management expenses (for investment companies)

## Tax computation logic

```
Accounting profit/(loss) per accounts           (from P&L)
  Add back: depreciation                        (not tax-deductible, replaced by CAs)
  Add back: entertaining                        (disallowable for CT)
  Add back: fines/penalties                     (disallowable)
  Add back: charitable donations (gift aid)     (claimed separately via box 340)
  Add back: other disallowable expenditure
  ─────────────────────────────────────
  Adjusted trading profit/(loss)

  Deduct: capital allowances                    (AIA / WDA on qualifying assets)
  ─────────────────────────────────────
  Tax-adjusted trading profit/(loss)

  Add: non-trading loan relationship income     (bank interest received)
  ─────────────────────────────────────
  Total profits before reliefs

  Deduct: losses brought forward                (from prior periods, max = profits)
  Deduct: qualifying charitable donations
  ─────────────────────────────────────
  Profits chargeable to Corporation Tax

  Apply CT rate:
    - Small profits rate: 19% (profits <= £50,000)
    - Main rate: 25% (profits > £250,000)
    - Marginal relief: between £50,000 and £250,000
    (thresholds divided by number of associated companies + 1)
  ─────────────────────────────────────
  Corporation Tax liability
```

## Tax computation iXBRL

Uses HMRC's DPL (Detailed Profit and Loss) taxonomy and CT Computations taxonomy.
Same approach as accounts iXBRL — XHTML with inline XBRL tags, different taxonomy concepts.

## Government Gateway submission

### Authentication
- User provides Government Gateway User ID + Password
- Software authenticates via the Transaction Engine
- Different from CH presenter model — USER authenticates, not software

### Submission flow
1. Build CT600 XML with IRmark (SHA-512 hash of body)
2. Attach computation iXBRL (base64)
3. Attach accounts iXBRL (base64)
4. Wrap in GovTalk envelope
5. POST to Transaction Engine
6. Receive correlation ID
7. Poll for response
8. Store receipt

### IRmark
SHA-512 hash of submission body (excluding IRmark element itself), base64-encoded.

## Build phases

### Phase CT-1: Tax computation engine (2-3 sessions)
### Phase CT-2: CT600 XML generator (2-3 sessions)
### Phase CT-3: HMRC submission (2-3 sessions)
### Phase CT-4: Recognition

## Out of scope (MVP)

- CT600 supplementary pages (R&D, group relief, overseas income, close company)
- Amended returns (original only for MVP)
- Short accounting periods / periods spanning 1 April (rate change splits)
- Group relief / consortium relief
- Associated company calculations for marginal relief thresholds
- Transfer pricing
- ATED (Annual Tax on Enveloped Dwellings)
