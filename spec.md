# Spec: FRS 105 iXBRL Filing Tool

## Goal
Self-service web app for UK micro-entity directors to prepare, generate, validate, and submit FRS 105 statutory accounts to Companies House. CT600 / HMRC filing is Phase 2.

## Stack

- React frontend (Vite or Next.js)
- TypeScript end-to-end
- Cloudflare Workers (API + submission gateway proxy)
- Cloudflare D1 (storage of company profiles, prior filings)
- Cloudflare R2 (archive of submitted iXBRL files + CH responses)
- No external Python required for MVP

## Scope (MVP)

- One company, FRS 105 micro-entity, full accounts to Companies House
- Inputs: company details + previous year and current year figures
- Output: validated iXBRL HTML file + successful CH submission with confirmation
- Single user (the director); no multi-tenant auth needed yet

## Out of scope (MVP)

- HMRC CT600 (Phase 2)
- Abridged or filleted variants
- FRS 102 1A (different taxonomy, defer)
- Multi-company / agent mode
- Audited accounts

## Rules and their sources

| Rule | Source | Format |
|------|--------|--------|
| FRS 105 accounting framework | FRC, FRS 105 The Financial Reporting Standard applicable to the Micro-entities Regime | PDF |
| FRS 105 XBRL taxonomy (current: 2025 edition) | frc.org.uk/library/standards-codes-policy/accounting-and-reporting/xbrl-frc-taxonomies/ | XSD + XML linkbases |
| Companies House minimum tagging requirements | gov.uk / CH technical guidance | PDF |
| Companies House Electronic Filing TIS (currently v5.7) | assets.publishing.service.gov.uk (search "Companies House TIS Accounts") | PDF / ODT |
| Companies House XML Gateway endpoint (live + test) | Per TIS appendix | URL |
| GovTalk envelope schema | TIS appendix | XSD |
| Inline XBRL specification | xbrl.org/Specification/inlineXBRL-part1/ | HTML/PDF |
| Micro-entity thresholds (current: £1m / £500k / 10) | Companies Act 2006 s384A, as amended 2024 | Statute |

## Data model (TypeScript interfaces — sketch)

```typescript
interface Filing {
  company: CompanyDetails;
  period: ReportingPeriod;        // current
  priorPeriod: ReportingPeriod;   // comparatives
  directors: Director[];
  signing: { date: string; signatoryId: string };
  balanceSheet: BalanceSheetFigures;     // both periods
  profitAndLoss: PnLFigures;             // both periods, may be excluded from CH filing
  notes: {
    employeesAverage: { current: number; prior: number };
    directorAdvances?: DirectorAdvancesNote;
    dividends?: { current: number; prior: number };
    // FRS 105 has minimal note requirements
  };
  publishPnL: boolean;  // micro-entities can choose
}
```

## Architecture

```
React UI (form-based account entry)
   ↓ POST JSON
Cloudflare Worker (validate inputs, generate iXBRL, validate iXBRL, submit, poll)
   ↓ ↑
   D1 (persistence) + R2 (artifact archive)
   ↓
Companies House XML Gateway (GovTalk over HTTPS)
```

## Building blocks (the actual work)

1. **Taxonomy concept map** — curated TS object mapping each data field to FRC FRS 105 taxonomy concept. ~30–50 entries. Each entry: `{ name, namespace, periodType (instant|duration), unitRef, decimals, balance (debit|credit) }`. Derived by reading the FRC 2025 taxonomy XSD/linkbase files. This is the most tedious step — but Claude Code can do it methodically from the schema files.

2. **iXBRL XHTML generator** — template literals or JSX-to-string. Walks the data model, emits XHTML with `<ix:nonFraction>`, `<ix:nonNumeric>`, `<ix:hidden>` tags. Emits the iXBRL header block (contexts, units, schema refs).

3. **Validator** — local TypeScript validation against CH minimum tagging rules + schema validation. For full XBRL semantic validation, ship the file to Arelle via its HTTP API (or run Arelle once locally during dev to confirm clean output and trust the generator).

4. **GovTalk submitter** — wraps the iXBRL as Base64 inside a GovTalk XML envelope, signs with presenter credentials, POSTs to CH gateway endpoint, polls for response.

5. **Persistence + audit** — store the submitted file in R2, store the gateway response, store filing history in D1.

6. **Pre-flight check screen** — show the user the iXBRL rendered as HTML (it's literally an XHTML doc) so they review what's being submitted.

## Phases

### Phase 0: Prerequisites (do in parallel, takes a week)

- Apply for Companies House Presenter Account (no credit account needed for accounts filing)
- Locate the Company Authentication Code for Four Two Strategy
- Download FRC FRS 105 2025 taxonomy ZIP from frc.org.uk
- Download CH TIS v5.7 (or current) for the gateway protocol spec
- Register on CH test/sandbox gateway environment

### Phase 1: Generator (target: 3–4 focused sessions)

- Set up project, define data model
- Build taxonomy concept map from FRC files
- Build iXBRL XHTML generator with templating
- Sample output for a known-good company (use ixbrl-reporter's micro-entity example as the test target)
- Validate output with Arelle until clean

### Phase 2: Submission (2–3 sessions)

- Build GovTalk envelope assembler
- Wire CH test gateway endpoint
- Submit dummy filings, iterate on rejections
- Implement polling loop for final response
- Persist results

### Phase 3: UX (2 sessions)

- Form UI for entering company details + figures
- Pre-submission rendered preview
- Submission status screen with CH response

### Phase 4: Real submission for Four Two Strategy

- Production gateway endpoint
- Real submission

## How to update for new taxonomy years

The FRC publishes a new taxonomy annually (current 2025 edition). To update:

1. Download new XSD/linkbase ZIP from FRC
2. Run a diff against the previous year's taxonomy concept set (Claude Code task)
3. Update the concept map for any renamed/added/deprecated concepts
4. Update the schema reference URI in the iXBRL header
5. Regression-test against the previous year's known-good filing

CH's gateway spec changes less often but is versioned (v5.7 currently). Watch for TIS updates on gov.uk.

## Reference implementations to read

- `github.com/cybermaggedon/ixbrl-reporter` — generator (Python, all UK frameworks)
- `github.com/cybermaggedon/gnucash-ch-filing` — Companies House gateway submission (Python). Read this for the GovTalk envelope structure.
- `github.com/cybermaggedon/ixbrl-reporter/tree/master/example/ch-micro` — working example of a CH micro-entity filing config
- `microaccounts.uk` — for UX inspiration; their form maps roughly to the FRS 105 minimum tagging set

## Validation strategy

- During development: run Arelle locally, validate each generated file
- During CI: snapshot tests of generated iXBRL against committed known-good outputs
- Before live submit: production check via CH test gateway

## Deliverables

- Public GitHub repo (consider sharing — there's a genuine gap in the market)
- Deployed Worker
- One successful filing for SC541815 on the live CH gateway
- A README that explains how to set up presenter credentials and run a filing
