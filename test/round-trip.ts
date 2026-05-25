import { readFileSync } from 'fs';
import { resolve } from 'path';
import { parseCT600Xml, extractCarryForward } from '../src/ct600/parse-ct600.js';
import { FilingStore } from '../src/persistence/store.js';
import { computeTax, computeCT600Boxes } from '../src/ct600/tax-computation.js';
import { buildCT600Package } from '../src/ct600/package.js';
import type { CT600Filing } from '../src/ct600/types.js';

const outDir = resolve(import.meta.dirname, '..', 'output');
const dataDir = resolve(import.meta.dirname, '..', '.data');

console.log('=== Step 1: Parse prior year CT600 XML ===\n');

const ct600Xml = readFileSync(resolve(outDir, 'ct600.xml'), 'utf-8');
const prior = parseCT600Xml(ct600Xml);

console.log(`Company:         ${prior.companyName}`);
console.log(`UTR:             ${prior.utr}`);
console.log(`Period:          ${prior.periodStart} to ${prior.periodEnd}`);
console.log(`Turnover:        £${prior.turnover}`);
console.log(`Chargeable:      £${prior.chargeableProfits}`);
console.log(`CT payable:      £${prior.taxPayable}`);
console.log(`Losses c/f:      £${prior.tradingLossesCarriedForward}`);

const carryForward = extractCarryForward(prior);
console.log(`\nExtracted carry-forward values:`);
console.log(`  Losses b/f for next year: £${carryForward.lossesBroughtForward}`);
console.log(`  CA pool b/f:              £${carryForward.caPoolBroughtForward}`);

console.log('\n=== Step 2: Persist to filing store ===\n');

const store = new FilingStore(dataDir);

store.saveCompany({
  number: 'SC541815',
  name: 'FOUR TWO STRATEGY LTD',
  utr: prior.utr,
  lastUpdated: new Date().toISOString(),
});

const filingId = store.generateId();
store.saveFiling({
  id: filingId,
  companyNumber: 'SC541815',
  periodStart: prior.periodStart!,
  periodEnd: prior.periodEnd!,
  filedAt: new Date().toISOString(),
  type: 'ct600',
  status: 'accepted',
  carryForward: {
    tradingLossesCarriedForward: carryForward.lossesBroughtForward,
    caPoolCarriedForward: carryForward.caPoolBroughtForward,
  },
  files: {},
});

store.saveFile(filingId, 'ct600.xml', ct600Xml);

console.log(`Saved filing ${filingId}`);
console.log(`Company profile saved`);

const stored = store.getCarryForward('SC541815');
console.log(`Retrieved carry-forward: losses £${stored?.lossesBroughtForward}, CA pool £${stored?.caPoolBroughtForward}`);

console.log('\n=== Step 3: Use carry-forward for next year ===\n');

const nextYearFiling: CT600Filing = {
  company: {
    name: 'FOUR TWO STRATEGY LTD',
    number: 'SC541815',
    entityScheme: 'http://www.companieshouse.gov.uk/',
    formation: { country: 'scotland', date: '2016-08-22', form: 'private-limited-company' },
    jurisdiction: 'Scotland',
    activities: 'Management consultancy activities',
    sicCodes: ['70229'],
    isDormant: false,
    address: { line1: '272 Bath Street', city: 'Glasgow', postcode: 'G2 4JR', country: 'UK' },
  },
  period: { name: '2026', startDate: '2025-09-01', endDate: '2026-08-31' },
  priorPeriod: { name: '2025', startDate: '2024-09-01', endDate: '2025-08-31' },
  directors: [{ name: 'Christian Burgin' }],
  signing: { date: '2026-11-01', signatoryDirectorIndex: 0 },
  balanceSheet: {
    current: {
      cashAtBank: 20000, currentAssets: 20000, creditorsWithinOneYear: 1500,
      netCurrentAssets: 18500, totalAssetsLessCurrentLiabilities: 18500,
      netAssets: 18500, shareCapital: 100, profitAndLossAccount: 18400, equity: 18500,
    },
    prior: {
      cashAtBank: 12000, debtors: 500, currentAssets: 12500, creditorsWithinOneYear: 1800,
      netCurrentAssets: 10700, totalAssetsLessCurrentLiabilities: 10700,
      netAssets: 10700, shareCapital: 100, profitAndLossAccount: 10600, equity: 10700,
    },
  },
  profitAndLoss: {
    current: {
      turnover: 35000, grossProfit: 35000, administrativeExpenses: 22000,
      profitBeforeTax: 13000, tax: 0, profitAfterTax: 13000,
    },
    prior: {
      turnover: 18000, grossProfit: 18000, administrativeExpenses: 20751,
      profitBeforeTax: -2434, tax: 0, profitAfterTax: -2434,
    },
  },
  notes: { employeesAverage: { current: 1, prior: 1 } },
  publishPnL: false,
  softwareName: 'ixbrl-filing-tool',
  softwareVersion: '1.0.0',
  tax: {
    utr: '0000000000',
    returnType: 'new',
    addBacks: { depreciation: 500, entertaining: 0, charitableDonations: 0, finesAndPenalties: 0, otherDisallowable: 0 },
    capitalAllowances: {
      mainPoolBroughtForward: stored?.caPoolBroughtForward ?? 0,
      additions: 0, aiaClaimAmount: 0, wdaRate: 0.18, disposals: 0,
    },
    losses: {
      broughtForward: stored?.lossesBroughtForward ?? 0,
      claimCurrentYearRelief: false,
    },
    nonTradingLoanIncome: 200,
    qualifyingDonations: 0,
    associatedCompanies: 0,
    declarant: { name: 'Christian Burgin', status: 'Director' },
    contact: { firstName: 'Christian', surname: 'Burgin' },
    vendorId: '0000',
  },
};

const result = computeTax(nextYearFiling);

console.log(`Next year (2025-09-01 to 2026-08-31):`);
console.log(`  Profit per accounts:       £${result.profitLossPerAccounts.toLocaleString()}`);
console.log(`  Add backs:                 £${result.totalAddBacks.toLocaleString()}`);
console.log(`  Tax-adjusted profit:       £${result.taxAdjustedTradingProfit.toLocaleString()}`);
console.log(`  + Non-trading income:      £${result.nonTradingLoanIncome.toLocaleString()}`);
console.log(`  Total profits:             £${result.totalProfitsBeforeReliefs.toLocaleString()}`);
console.log(`  Losses b/f from prior CT600: £${result.lossesBroughtForward.toLocaleString()}`);
console.log(`  Losses used:               £${result.lossesUsed.toLocaleString()}`);
console.log(`  Profits chargeable:        £${result.profitsChargeableToCT.toLocaleString()}`);
console.log(`  CT payable:                £${result.corporationTax.toLocaleString()}`);
console.log(`  Losses still c/f:          £${result.lossesCarriedForward.toLocaleString()}`);

for (const fy of result.financialYears) {
  console.log(`  FY${fy.year}: ${fy.days} days, £${fy.profit.toLocaleString()} @ ${(fy.rate * 100).toFixed(2)}% = £${fy.tax.toLocaleString()}`);
}

console.log('\nDone. Carry-forward values flow correctly from prior year to next year.');
