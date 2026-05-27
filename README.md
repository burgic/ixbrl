# ixbrl

TypeScript library for generating UK company filings — FRS 105 micro-entity accounts (iXBRL) for Companies House and CT600 Corporation Tax Returns for HMRC.

## Features

- **Accounts iXBRL** — generates FRS 105 micro-entity accounts as Inline XBRL, tagged with the FRS 102 taxonomy, ready for Companies House filing
- **CT600 tax computation** — computes corporation tax including add-backs, capital allowances (AIA + WDA), loss relief (s37 current year, losses brought forward), qualifying donations, financial year splitting, marginal relief with time-apportioned thresholds, and R&D tax relief
- **R&D tax relief** — merged R&D scheme (20% above-the-line credit with CT set-off and payable credit) and ERIS (86% enhanced deduction for R&D-intensive loss-makers with 14.5% payable credit)
- **CT600 XML** — builds the full GovTalk envelope with IRmark, base64-encoded iXBRL attachments (computation + accounts), and all required CT600 boxes
- **HMRC submission** — submit CT600 packages to the HMRC Transaction Engine (test and live gateways), with polling for acknowledgement
- **Companies House submission** — submit accounts via the CH GovTalk gateway
- **Validation** — validates both accounts filings (balance sheet arithmetic, date ordering, period limits) and CT600 filings (UTR format, WDA rate bounds, required fields)
- **Parsing** — extract data from prior CT600 XML or computation iXBRL for carry-forward values
- **Persistence** — local filing store for saving and retrieving filing records

## Install

```
npm install
```

## Build

```
npm run build
```

## Test

```
npm test
```

213 tests covering tax computation, R&D tax relief, validation, iXBRL output structure, CT600 XML generation, 15 end-to-end scenarios, and edge cases.

## Usage

### Generate accounts iXBRL

```typescript
import { generateIxbrl, validateFiling } from 'ixbrl';
import type { Filing } from 'ixbrl';

const filing: Filing = {
  company: { name: 'EXAMPLE LTD', number: '12345678', /* ... */ },
  period: { name: '2025', startDate: '2024-09-01', endDate: '2025-08-31' },
  priorPeriod: { name: '2024', startDate: '2023-09-01', endDate: '2024-08-31' },
  balanceSheet: { current: { /* ... */ }, prior: { /* ... */ } },
  directors: [{ name: 'J Smith' }],
  signing: { date: '2025-11-01', signatoryDirectorIndex: 0 },
  // ...
};

const errors = validateFiling(filing);
if (errors.length === 0) {
  const ixbrl = generateIxbrl(filing);
}
```

### Compute and file CT600

```typescript
import {
  computeTax,
  computeCT600Boxes,
  generateComputationIxbrl,
  buildCT600Xml,
  buildCT600Package,
  submitAndPollHMRC,
  validateCT600Filing,
} from 'ixbrl';
import type { CT600Filing } from 'ixbrl';

const ct600Filing: CT600Filing = {
  // ...company, period, balanceSheet, profitAndLoss...
  tax: {
    utr: '1234567890',
    returnType: 'new',
    addBacks: { depreciation: 500, entertaining: 0, charitableDonations: 0, finesAndPenalties: 0, otherDisallowable: 0 },
    capitalAllowances: { mainPoolBroughtForward: 0, additions: 0, aiaClaimAmount: 0, wdaRate: 0.18, disposals: 0 },
    losses: { broughtForward: 0, claimCurrentYearRelief: false },
    rdClaim: {
      scheme: 'merged',
      qualifyingExpenditure: 50000,
      staffCosts: 30000,
      subcontractorCosts: 15000,
      consumables: 5000,
      payeNicLiability: 20000,
    },
    nonTradingLoanIncome: 0,
    qualifyingDonations: 0,
    associatedCompanies: 0,
    declarant: { name: 'J Smith', status: 'Director' },
    contact: { firstName: 'J', surname: 'Smith' },
    vendorId: '0000',
  },
};

// Validate
const errors = validateCT600Filing(ct600Filing);

// Compute
const result = computeTax(ct600Filing);
const boxes = computeCT600Boxes(ct600Filing, result);

// Generate documents
const computationIxbrl = generateComputationIxbrl(ct600Filing, result);
const accountsIxbrl = generateIxbrl(ct600Filing);
const ct600Xml = buildCT600Xml(ct600Filing, boxes, result, computationIxbrl, accountsIxbrl);

// Package and submit
const pkg = buildCT600Package(ct600Filing, result);
const response = await submitAndPollHMRC(ct600Xml, ct600Filing.hmrcCredentials!);
```

### Parse prior CT600

```typescript
import { parseCT600Xml, extractCarryForward } from 'ixbrl';

const priorData = parseCT600Xml(priorCt600Xml);
const carryForward = extractCarryForward(priorData);
// carryForward.lossesCarriedForward, carryForward.capitalAllowancesPoolCarriedForward
```

## Project structure

```
src/
  index.ts                  Public API exports
  types/filing.ts           Filing, BalanceSheet, P&L types
  taxonomy/                 XBRL taxonomy concepts, namespaces, dimensions
  generator/                Accounts iXBRL generator (contexts, facts, styles)
  validator/validator.ts    Filing and CT600 validation
  ct600/
    types.ts                CT600Filing, TaxData, TaxComputationResult types
    tax-computation.ts      Corporation tax computation engine
    computation-ixbrl.ts    Tax computation iXBRL generator
    ct600-xml.ts            CT600 GovTalk XML builder + IRmark
    package.ts              CT600 submission package builder
    parse-ct600.ts          CT600 XML/iXBRL parser for carry-forward
  submission/
    govtalk.ts              Companies House GovTalk submission
    hmrc-gateway.ts         HMRC Transaction Engine submission + polling
  persistence/store.ts      Local filing store
  utils/xml.ts              Shared XML utilities
test/
  tax-computation.test.ts   Core computation tests
  rd-tax.test.ts            R&D tax relief tests (merged + ERIS)
  validator.test.ts         Validation tests
  ixbrl-output.test.ts      iXBRL output structure tests
  xml-utils.test.ts         XML utility tests
  scenarios.test.ts         15 end-to-end scenarios
  edge-cases.test.ts        Boundary and edge case tests
```

## Tax computation

The computation engine handles:

- **Add-backs** — depreciation, entertaining, charitable donations, fines, other disallowable expenses
- **Capital allowances** — Annual Investment Allowance (capped at additions), Writing Down Allowance at configurable rate, pool carry-forward
- **Loss relief** — s37 CTA 2010 current year relief (optional, capped at total profits), losses brought forward (applied after s37), trading loss carry-forward
- **Financial year splitting** — periods spanning 1 April are split across financial years with profit apportioned by days
- **Marginal relief** — thresholds (£50k/£250k) are time-apportioned per financial year portion and divided by associated companies + 1
- **CT600 boxes** — maps computation results to all required CT600 box numbers

## R&D tax relief

Supports the two post-April 2024 R&D schemes:

### Merged scheme (all companies)

The default R&D scheme from 1 April 2024, replacing the old SME and RDEC schemes.

- **Credit rate**: 20% of qualifying R&D expenditure
- **Above the line**: the credit is taxable trading income
- **Set-off**: credit is first set against the CT liability
- **Payable credit**: any excess credit can be claimed as cash, subject to a PAYE/NIC cap
- **Net benefit** for a 25% CT payer: 15% of qualifying expenditure

### ERIS (Enhanced R&D Intensive Support)

For R&D-intensive loss-making SMEs.

- **Eligibility**: qualifying R&D expenditure must be ≥ 30% of total company expenditure
- **Additional deduction**: 86% of qualifying expenditure (total deduction = 186%)
- **Payable credit**: 14.5% of the surrenderable trading loss
- Only available to loss-making companies (or companies made loss-making by the deduction)

### R&D input

```typescript
rdClaim: {
  scheme: 'merged',              // or 'eris'
  qualifyingExpenditure: 50000,
  staffCosts: 30000,             // optional breakdown
  subcontractorCosts: 15000,
  consumables: 5000,
  payeNicLiability: 20000,       // caps payable credit (merged only)
  totalExpenditure: 100000,      // required for ERIS intensity check
}
```

## Supported rates

| Financial Year | Small profits rate | Main rate | Lower limit | Upper limit |
|---|---|---|---|---|
| 2023 | 19% | 25% | £50,000 | £250,000 |
| 2024 | 19% | 25% | £50,000 | £250,000 |
| 2025 | 19% | 25% | £50,000 | £250,000 |

## License

ISC
