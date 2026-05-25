import { writeFileSync, mkdirSync } from 'fs';
import { resolve } from 'path';
import { computeTax, computeCT600Boxes } from '../src/ct600/tax-computation.js';
import { generateComputationIxbrl } from '../src/ct600/computation-ixbrl.js';
import { buildCT600Xml } from '../src/ct600/ct600-xml.js';
import { generateIxbrl } from '../src/generator/ixbrl.js';
import type { CT600Filing } from '../src/ct600/types.js';

const filing: CT600Filing = {
  company: {
    name: 'FOUR TWO STRATEGY LTD',
    number: 'SC541815',
    entityScheme: 'http://www.companieshouse.gov.uk/',
    formation: {
      country: 'scotland',
      date: '2016-08-22',
      form: 'private-limited-company',
    },
    jurisdiction: 'Scotland',
    activities: 'Management consultancy activities',
    sicCodes: ['70229'],
    isDormant: false,
    address: {
      line1: '272 Bath Street',
      city: 'Glasgow',
      postcode: 'G2 4JR',
      country: 'UK',
    },
  },
  period: {
    name: '2025',
    startDate: '2024-09-01',
    endDate: '2025-08-31',
  },
  priorPeriod: {
    name: '2024',
    startDate: '2023-09-01',
    endDate: '2024-08-31',
  },
  directors: [{ name: 'Christian Burgin' }],
  signing: {
    date: '2025-11-01',
    signatoryDirectorIndex: 0,
  },
  balanceSheet: {
    current: {
      cashAtBank: 12000,
      debtors: 500,
      currentAssets: 12500,
      creditorsWithinOneYear: 1800,
      netCurrentAssets: 10700,
      totalAssetsLessCurrentLiabilities: 10700,
      netAssets: 10700,
      shareCapital: 100,
      profitAndLossAccount: 10600,
      equity: 10700,
    },
    prior: {
      cashAtBank: 15000,
      currentAssets: 15000,
      creditorsWithinOneYear: 2000,
      netCurrentAssets: 13000,
      totalAssetsLessCurrentLiabilities: 13000,
      netAssets: 13000,
      shareCapital: 100,
      profitAndLossAccount: 12900,
      equity: 13000,
    },
  },
  profitAndLoss: {
    current: {
      turnover: 18000,
      costOfSales: 0,
      grossProfit: 18000,
      administrativeExpenses: 20751,
      profitBeforeTax: -2434,
      tax: 0,
      profitAfterTax: -2434,
    },
    prior: {
      turnover: 25000,
      costOfSales: 0,
      grossProfit: 25000,
      administrativeExpenses: 19000,
      profitBeforeTax: 6000,
      tax: 1140,
      profitAfterTax: 4860,
    },
  },
  notes: {
    employeesAverage: { current: 1, prior: 1 },
  },
  publishPnL: false,
  softwareName: 'ixbrl-filing-tool',
  softwareVersion: '1.0.0',

  tax: {
    utr: '0000000000',
    returnType: 'new',
    addBacks: {
      depreciation: 637,
      entertaining: 0,
      charitableDonations: 20,
      finesAndPenalties: 0,
      otherDisallowable: 0,
    },
    capitalAllowances: {
      mainPoolBroughtForward: 0,
      additions: 0,
      aiaClaimAmount: 0,
      wdaRate: 0.18,
      disposals: 0,
    },
    losses: {
      broughtForward: 0,
      claimCurrentYearRelief: true,
    },
    nonTradingLoanIncome: 317,
    qualifyingDonations: 0,
    associatedCompanies: 0,
    declarant: {
      name: 'Christian Burgin',
      status: 'Director',
    },
    contact: {
      firstName: 'Christian',
      surname: 'Burgin',
      email: 'christian@spectinga.com',
      phone: '07000000000',
    },
    vendorId: '0000',
  },
};

console.log('Computing tax...');
const result = computeTax(filing);

console.log('\n=== Tax Computation Result ===');
console.log(`Profit/(loss) per accounts:      £${result.profitLossPerAccounts.toLocaleString()}`);
console.log(`Add backs:                       £${result.totalAddBacks.toLocaleString()}`);
console.log(`Adjusted trading profit/(loss):  £${result.adjustedTradingProfit.toLocaleString()}`);
console.log(`Capital allowances:              £${result.capitalAllowances.totalAllowances.toLocaleString()}`);
console.log(`Tax-adjusted trading profit:     £${result.taxAdjustedTradingProfit.toLocaleString()}`);
console.log(`Non-trading loan income:         £${result.nonTradingLoanIncome.toLocaleString()}`);
console.log(`Total profits before reliefs:    £${result.totalProfitsBeforeReliefs.toLocaleString()}`);
console.log(`Profits chargeable to CT:        £${result.profitsChargeableToCT.toLocaleString()}`);
console.log(`Corporation Tax:                 £${result.corporationTax.toLocaleString()}`);
console.log(`Trading loss carried forward:    £${result.tradingLossCarriedForward.toLocaleString()}`);
console.log(`\nFinancial year splits:`);
for (const fy of result.financialYears) {
  console.log(`  FY${fy.year}: ${fy.days} days, £${fy.profit.toLocaleString()} @ ${(fy.rate * 100).toFixed(2)}% = £${fy.tax.toLocaleString()}`);
}

const boxes = computeCT600Boxes(filing, result);
console.log('\n=== Key CT600 Boxes ===');
console.log(`Box 145 (Turnover):              £${boxes.box145}`);
console.log(`Box 155 (Trading profits):       £${boxes.box155}`);
console.log(`Box 172 (Loan income):           £${boxes.box172}`);
console.log(`Box 235 (Total profits):         £${boxes.box235}`);
console.log(`Box 315 (Chargeable):            £${boxes.box315}`);
console.log(`Box 430 (CT chargeable):         £${boxes.box430}`);
console.log(`Box 525 (Tax payable):           £${boxes.box525}`);
console.log(`Box 780 (Losses c/f):            £${boxes.box780}`);

const outDir = resolve(import.meta.dirname, '..', 'output');
mkdirSync(outDir, { recursive: true });

console.log('\nGenerating computation iXBRL...');
const compIxbrl = generateComputationIxbrl(filing, result);
writeFileSync(resolve(outDir, 'computation.html'), compIxbrl, 'utf-8');
console.log(`  → output/computation.html (${(compIxbrl.length / 1024).toFixed(1)} KB)`);

console.log('Generating accounts iXBRL...');
const acctIxbrl = generateIxbrl(filing);
writeFileSync(resolve(outDir, 'accounts.html'), acctIxbrl, 'utf-8');
console.log(`  → output/accounts.html (${(acctIxbrl.length / 1024).toFixed(1)} KB)`);

console.log('Generating CT600 XML (test mode)...');
const ct600 = buildCT600Xml(filing, boxes, result, compIxbrl, acctIxbrl, true);
writeFileSync(resolve(outDir, 'ct600.xml'), ct600, 'utf-8');
console.log(`  → output/ct600.xml (${(ct600.length / 1024).toFixed(1)} KB)`);

console.log('\nDone. Open output/computation.html in a browser to review the tax computation.');
