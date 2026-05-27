import { describe, it, expect } from 'vitest';
import { computeTax, computeCT600Boxes } from '../src/ct600/tax-computation.js';
import { generateComputationIxbrl } from '../src/ct600/computation-ixbrl.js';
import { generateIxbrl } from '../src/generator/ixbrl.js';
import { buildCT600Xml } from '../src/ct600/ct600-xml.js';
import { validateCT600Filing } from '../src/validator/validator.js';
import type { CT600Filing } from '../src/ct600/types.js';

function makeCT600Filing(overrides: {
  turnover: number;
  expenses: number;
  addBacks?: Partial<CT600Filing['tax']['addBacks']>;
  capitalAllowances?: Partial<CT600Filing['tax']['capitalAllowances']>;
  losses?: Partial<CT600Filing['tax']['losses']>;
  nonTradingLoanIncome?: number;
  qualifyingDonations?: number;
  associatedCompanies?: number;
  taxAlreadyPaid?: number;
  periodStart?: string;
  periodEnd?: string;
  priorTurnover?: number;
  priorExpenses?: number;
}): CT600Filing {
  const profitBeforeTax = overrides.turnover - overrides.expenses;
  const priorTurnover = overrides.priorTurnover ?? 20000;
  const priorExpenses = overrides.priorExpenses ?? 15000;

  return {
    company: {
      name: 'SCENARIO TEST LTD',
      number: 'SC123456',
      entityScheme: 'http://www.companieshouse.gov.uk/',
      formation: { country: 'scotland', date: '2020-01-01', form: 'private-limited-company' },
      jurisdiction: 'Scotland',
      activities: 'Software development',
      sicCodes: ['62012'],
      isDormant: false,
      address: { line1: '10 Test Road', city: 'Edinburgh', postcode: 'EH1 1AA', country: 'UK' },
    },
    period: {
      name: '2025',
      startDate: overrides.periodStart ?? '2024-09-01',
      endDate: overrides.periodEnd ?? '2025-08-31',
    },
    priorPeriod: { name: '2024', startDate: '2023-09-01', endDate: '2024-08-31' },
    directors: [{ name: 'Jane Smith' }],
    signing: { date: '2025-11-15', signatoryDirectorIndex: 0 },
    balanceSheet: {
      current: { cashAtBank: 50000, currentAssets: 50000, netCurrentAssets: 50000, totalAssetsLessCurrentLiabilities: 50000, netAssets: 50000, shareCapital: 1, profitAndLossAccount: 49999, equity: 50000 },
      prior: { cashAtBank: 30000, currentAssets: 30000, netCurrentAssets: 30000, totalAssetsLessCurrentLiabilities: 30000, netAssets: 30000, shareCapital: 1, profitAndLossAccount: 29999, equity: 30000 },
    },
    profitAndLoss: {
      current: {
        turnover: overrides.turnover,
        grossProfit: overrides.turnover,
        administrativeExpenses: overrides.expenses,
        profitBeforeTax,
        tax: 0,
        profitAfterTax: profitBeforeTax,
      },
      prior: {
        turnover: priorTurnover,
        grossProfit: priorTurnover,
        administrativeExpenses: priorExpenses,
        profitBeforeTax: priorTurnover - priorExpenses,
        tax: 0,
        profitAfterTax: priorTurnover - priorExpenses,
      },
    },
    notes: { employeesAverage: { current: 1, prior: 1 } },
    publishPnL: false,
    softwareName: 'ixbrl-filing-tool',
    softwareVersion: '1.0.0',
    tax: {
      utr: '1234567890',
      returnType: 'new',
      addBacks: {
        depreciation: overrides.addBacks?.depreciation ?? 0,
        entertaining: overrides.addBacks?.entertaining ?? 0,
        charitableDonations: overrides.addBacks?.charitableDonations ?? 0,
        finesAndPenalties: overrides.addBacks?.finesAndPenalties ?? 0,
        otherDisallowable: overrides.addBacks?.otherDisallowable ?? 0,
      },
      capitalAllowances: {
        mainPoolBroughtForward: overrides.capitalAllowances?.mainPoolBroughtForward ?? 0,
        additions: overrides.capitalAllowances?.additions ?? 0,
        aiaClaimAmount: overrides.capitalAllowances?.aiaClaimAmount ?? 0,
        wdaRate: overrides.capitalAllowances?.wdaRate ?? 0.18,
        disposals: overrides.capitalAllowances?.disposals ?? 0,
      },
      losses: {
        broughtForward: overrides.losses?.broughtForward ?? 0,
        claimCurrentYearRelief: overrides.losses?.claimCurrentYearRelief ?? false,
      },
      nonTradingLoanIncome: overrides.nonTradingLoanIncome ?? 0,
      qualifyingDonations: overrides.qualifyingDonations ?? 0,
      associatedCompanies: overrides.associatedCompanies ?? 0,
      taxAlreadyPaid: overrides.taxAlreadyPaid ?? 0,
      declarant: { name: 'Jane Smith', status: 'Director' },
      contact: { firstName: 'Jane', surname: 'Smith', email: 'jane@test.com' },
      vendorId: '0000',
    },
  };
}

function runFullPipeline(filing: CT600Filing) {
  const validationErrors = validateCT600Filing(filing);
  const criticalErrors = validationErrors.filter((e) => e.severity === 'error');
  const result = computeTax(filing);
  const boxes = computeCT600Boxes(filing, result);
  const compIxbrl = generateComputationIxbrl(filing, result);
  const acctIxbrl = generateIxbrl(filing);
  const ct600Xml = buildCT600Xml(filing, boxes, result, compIxbrl, acctIxbrl, true);

  return { validationErrors, criticalErrors, result, boxes, compIxbrl, acctIxbrl, ct600Xml };
}

// ─────────────────────────────────────────────────────
// Scenario 1: Sole-director consultancy, £30k profit
// Expect: small profits rate (19%), ~£5,700 CT
// ─────────────────────────────────────────────────────
describe('Scenario 1: Simple profitable consultancy, £30k profit', () => {
  const filing = makeCT600Filing({ turnover: 45000, expenses: 15000 });
  const { criticalErrors, result, boxes, ct600Xml } = runFullPipeline(filing);

  it('passes validation', () => {
    expect(criticalErrors).toHaveLength(0);
  });

  it('computes correct profit chain', () => {
    expect(result.profitLossPerAccounts).toBe(30000);
    expect(result.totalAddBacks).toBe(0);
    expect(result.taxAdjustedTradingProfit).toBe(30000);
    expect(result.profitsChargeableToCT).toBe(30000);
  });

  it('applies 19% small profits rate', () => {
    for (const fy of result.financialYears) {
      expect(fy.rate).toBe(0.19);
    }
    expect(result.corporationTax).toBe(5700);
  });

  it('has no losses', () => {
    expect(result.tradingLossCarriedForward).toBe(0);
    expect(result.lossesUsed).toBe(0);
  });

  it('FY split totals 365 days', () => {
    const totalDays = result.financialYears.reduce((s, f) => s + f.days, 0);
    expect(totalDays).toBe(365);
  });

  it('FY tax sums to total CT', () => {
    const fyTaxTotal = result.financialYears.reduce((s, f) => s + f.tax, 0);
    expect(Math.abs(fyTaxTotal - result.corporationTax)).toBeLessThan(0.02);
  });

  it('boxes are consistent', () => {
    expect(boxes.box145).toBe(45000);
    expect(boxes.box155).toBe(30000);
    expect(boxes.box315).toBe(30000);
    expect(boxes.box430).toBe(5700);
    expect(boxes.box525).toBe(5700);
  });

  it('generates valid CT600 XML', () => {
    expect(ct600Xml).toContain('<CompanyTaxReturn');
    expect(ct600Xml).not.toContain('PLACEHOLDER');
  });
});

// ─────────────────────────────────────────────────────
// Scenario 2: Loss-making year, s37 relief against bank interest
// Turnover £18k, expenses £22k = -£4k loss
// Plus £500 bank interest. Claim s37: offset £500 against interest.
// Remaining loss £3,500 carried forward.
// ─────────────────────────────────────────────────────
describe('Scenario 2: Loss-making with s37 relief against non-trading income', () => {
  const filing = makeCT600Filing({
    turnover: 18000,
    expenses: 22000,
    nonTradingLoanIncome: 500,
    losses: { broughtForward: 0, claimCurrentYearRelief: true },
  });
  const { criticalErrors, result, boxes } = runFullPipeline(filing);

  it('passes validation', () => {
    expect(criticalErrors).toHaveLength(0);
  });

  it('computes correct loss', () => {
    expect(result.profitLossPerAccounts).toBe(-4000);
    expect(result.taxAdjustedTradingProfit).toBe(-4000);
  });

  it('total profits = non-trading income only', () => {
    expect(result.totalProfitsBeforeReliefs).toBe(500);
  });

  it('s37 relief offsets non-trading income', () => {
    expect(result.currentYearLossRelief).toBe(500);
    expect(result.profitsChargeableToCT).toBe(0);
  });

  it('remaining loss carried forward', () => {
    expect(result.tradingLossCarriedForward).toBe(3500);
  });

  it('zero CT payable', () => {
    expect(result.corporationTax).toBe(0);
    expect(boxes.box430).toBe(0);
    expect(boxes.box525).toBe(0);
  });

  it('box 780 shows losses c/f', () => {
    expect(boxes.box780).toBe(3500);
  });
});

// ─────────────────────────────────────────────────────
// Scenario 3: Profitable year with losses brought forward
// £40k profit, £15k losses b/f. Chargeable = £25k. CT @ 19% = £4,750
// ─────────────────────────────────────────────────────
describe('Scenario 3: Profitable with losses brought forward', () => {
  const filing = makeCT600Filing({
    turnover: 55000,
    expenses: 15000,
    losses: { broughtForward: 15000, claimCurrentYearRelief: false },
  });
  const { criticalErrors, result, boxes } = runFullPipeline(filing);

  it('passes validation', () => {
    expect(criticalErrors).toHaveLength(0);
  });

  it('uses all losses b/f', () => {
    expect(result.lossesBroughtForward).toBe(15000);
    expect(result.lossesUsed).toBe(15000);
    expect(result.lossesCarriedForward).toBe(0);
  });

  it('chargeable profits reduced by losses', () => {
    expect(result.profitsChargeableToCT).toBe(25000);
  });

  it('CT at 19%', () => {
    expect(result.corporationTax).toBe(4750);
  });

  it('box 160 does not exceed trading profits', () => {
    expect(boxes.box160).toBeLessThanOrEqual(boxes.box155);
    expect(boxes.box160).toBe(15000);
  });
});

// ─────────────────────────────────────────────────────
// Scenario 4: Losses b/f exceed profits — partial use
// £10k profit, £25k losses b/f. Use £10k, carry forward £15k.
// ─────────────────────────────────────────────────────
describe('Scenario 4: Losses b/f exceed profits', () => {
  const filing = makeCT600Filing({
    turnover: 25000,
    expenses: 15000,
    losses: { broughtForward: 25000, claimCurrentYearRelief: false },
  });
  const { result, boxes } = runFullPipeline(filing);

  it('caps loss usage at available profits', () => {
    expect(result.lossesUsed).toBe(10000);
    expect(result.lossesCarriedForward).toBe(15000);
  });

  it('zero chargeable profits', () => {
    expect(result.profitsChargeableToCT).toBe(0);
    expect(result.corporationTax).toBe(0);
  });

  it('box 165 is not negative', () => {
    expect(boxes.box165).toBeGreaterThanOrEqual(0);
  });
});

// ─────────────────────────────────────────────────────
// Scenario 5: Marginal relief band (£50k < profits < £250k)
// £100k profit. Main rate would be £25k, but marginal relief applies.
// ─────────────────────────────────────────────────────
describe('Scenario 5: Marginal relief band — £100k profit', () => {
  const filing = makeCT600Filing({ turnover: 130000, expenses: 30000 });
  const { result } = runFullPipeline(filing);

  it('profits in marginal band', () => {
    expect(result.profitsChargeableToCT).toBe(100000);
  });

  it('marginal relief is applied', () => {
    expect(result.marginalRelief).toBeGreaterThan(0);
  });

  it('CT is between 19% and 25%', () => {
    const effectiveRate = result.corporationTax / result.profitsChargeableToCT;
    expect(effectiveRate).toBeGreaterThan(0.19);
    expect(effectiveRate).toBeLessThan(0.25);
  });

  it('CT is less than main rate', () => {
    const mainRateTax = 100000 * 0.25;
    expect(result.corporationTax).toBeLessThan(mainRateTax);
  });

  it('marginal relief sums across FYs correctly', () => {
    let expectedMR = 0;
    const totalDays = result.financialYears.reduce((s, f) => s + f.days, 0);
    for (const fy of result.financialYears) {
      const proportion = fy.days / totalDays;
      const upperLimit = 250000 * proportion;
      if (fy.profit < upperLimit && fy.profit > 0) {
        expectedMR += (3 / 200) * (upperLimit - fy.profit);
      }
    }
    expect(Math.abs(result.marginalRelief - expectedMR)).toBeLessThan(1);
  });
});

// ─────────────────────────────────────────────────────
// Scenario 6: Below £50k lower limit — pure 19%
// £49,999 profit. Should get flat 19%.
// ─────────────────────────────────────────────────────
describe('Scenario 6: Just under small profits limit — £49,999', () => {
  const filing = makeCT600Filing({ turnover: 64999, expenses: 15000 });
  const { result } = runFullPipeline(filing);

  it('all at 19%', () => {
    for (const fy of result.financialYears) {
      expect(fy.rate).toBe(0.19);
    }
  });

  it('no marginal relief', () => {
    expect(result.marginalRelief).toBe(0);
  });

  it('CT = 19% of profits', () => {
    expect(result.corporationTax).toBe(Math.round(49999 * 0.19 * 100) / 100);
  });
});

// ─────────────────────────────────────────────────────
// Scenario 7: Above £250k — pure 25%
// £300k profit. Main rate flat.
// ─────────────────────────────────────────────────────
describe('Scenario 7: Above upper limit — £300k profit', () => {
  const filing = makeCT600Filing({ turnover: 350000, expenses: 50000 });
  const { result } = runFullPipeline(filing);

  it('all at 25%', () => {
    for (const fy of result.financialYears) {
      expect(fy.rate).toBe(0.25);
    }
  });

  it('no marginal relief', () => {
    expect(result.marginalRelief).toBe(0);
  });

  it('CT = 25% of profits (within rounding)', () => {
    expect(Math.abs(result.corporationTax - 75000)).toBeLessThanOrEqual(0.02);
  });
});

// ─────────────────────────────────────────────────────
// Scenario 8: Capital allowances (AIA + WDA)
// £60k profit, bought £10k equipment, claim £8k AIA, rest WDA 18%
// ─────────────────────────────────────────────────────
describe('Scenario 8: Capital allowances with AIA and WDA', () => {
  const filing = makeCT600Filing({
    turnover: 80000,
    expenses: 20000,
    addBacks: { depreciation: 3000 },
    capitalAllowances: {
      mainPoolBroughtForward: 5000,
      additions: 10000,
      aiaClaimAmount: 8000,
      wdaRate: 0.18,
      disposals: 0,
    },
  });
  const { result } = runFullPipeline(filing);

  it('add-backs increase adjusted profit', () => {
    expect(result.profitLossPerAccounts).toBe(60000);
    expect(result.adjustedTradingProfit).toBe(63000);
  });

  it('AIA capped at additions', () => {
    expect(result.capitalAllowances.aiaAmount).toBe(8000);
  });

  it('WDA on remaining pool', () => {
    const expectedBalanceForWDA = 5000 + 10000 - 8000;
    expect(result.capitalAllowances.balanceForWDA).toBe(expectedBalanceForWDA);
    const expectedWDA = Math.round(expectedBalanceForWDA * 0.18 * 100) / 100;
    expect(result.capitalAllowances.wdaAmount).toBe(expectedWDA);
  });

  it('total allowances = AIA + WDA', () => {
    expect(result.capitalAllowances.totalAllowances).toBe(
      result.capitalAllowances.aiaAmount + result.capitalAllowances.wdaAmount,
    );
  });

  it('pool carried forward', () => {
    const expected = result.capitalAllowances.balanceForWDA - result.capitalAllowances.wdaAmount;
    expect(result.capitalAllowances.poolCarriedForward).toBe(expected);
    expect(expected).toBeGreaterThan(0);
  });

  it('tax-adjusted profit reduced by CAs', () => {
    expect(result.taxAdjustedTradingProfit).toBe(
      result.adjustedTradingProfit - result.capitalAllowances.totalAllowances,
    );
  });
});

// ─────────────────────────────────────────────────────
// Scenario 9: Associated companies reduce thresholds
// £40k profit, 1 associated company → limits halved
// Lower limit = £25k, upper = £125k → falls in marginal band
// ─────────────────────────────────────────────────────
describe('Scenario 9: Associated company halves thresholds', () => {
  const filing = makeCT600Filing({
    turnover: 100000,
    expenses: 30000,
    associatedCompanies: 1,
  });
  const { result } = runFullPipeline(filing);

  it('£70k profit falls in marginal band with 1 associated (limits halved to £25k/£125k)', () => {
    expect(result.profitsChargeableToCT).toBe(70000);
    expect(result.marginalRelief).toBeGreaterThan(0);
  });

  it('effective rate is between 19% and 25%', () => {
    const effectiveRate = result.corporationTax / result.profitsChargeableToCT;
    expect(effectiveRate).toBeGreaterThan(0.19);
    expect(effectiveRate).toBeLessThan(0.25);
  });
});

// ─────────────────────────────────────────────────────
// Scenario 10: Qualifying charitable donations
// £30k profit, £2k gift aid. Chargeable = £28k.
// ─────────────────────────────────────────────────────
describe('Scenario 10: Qualifying charitable donations', () => {
  const filing = makeCT600Filing({
    turnover: 45000,
    expenses: 15000,
    addBacks: { charitableDonations: 2000 },
    qualifyingDonations: 2000,
  });
  const { result, boxes } = runFullPipeline(filing);

  it('donations added back then deducted separately', () => {
    expect(result.totalAddBacks).toBe(2000);
    expect(result.adjustedTradingProfit).toBe(32000);
  });

  it('qualifying donations reduce chargeable profits', () => {
    expect(result.qualifyingDonations).toBe(2000);
    expect(result.profitsChargeableToCT).toBe(30000);
  });

  it('box 305 shows donations', () => {
    expect(boxes.box305).toBe(2000);
  });
});

// ─────────────────────────────────────────────────────
// Scenario 11: Tax already paid (payment on account)
// £30k profit = £5,700 CT. Already paid £3,000.
// ─────────────────────────────────────────────────────
describe('Scenario 11: Tax already paid', () => {
  const filing = makeCT600Filing({
    turnover: 45000,
    expenses: 15000,
    taxAlreadyPaid: 3000,
  });
  const { result, boxes } = runFullPipeline(filing);

  it('CT computed ignoring payments', () => {
    expect(result.corporationTax).toBe(5700);
  });

  it('box 510 shows tax already paid', () => {
    expect(boxes.box510).toBe(3000);
  });

  it('box 525 shows net payable', () => {
    expect(boxes.box525).toBe(2700);
  });
});

// ─────────────────────────────────────────────────────
// Scenario 12: Period within a single financial year (1 Apr–31 Mar)
// ─────────────────────────────────────────────────────
describe('Scenario 12: Single financial year period', () => {
  const filing = makeCT600Filing({
    turnover: 45000,
    expenses: 15000,
    periodStart: '2025-04-01',
    periodEnd: '2026-03-31',
  });
  const { result } = runFullPipeline(filing);

  it('only one FY split', () => {
    expect(result.financialYears).toHaveLength(1);
    expect(result.financialYears[0].year).toBe(2025);
  });

  it('365 days', () => {
    expect(result.financialYears[0].days).toBe(365);
  });

  it('all profit allocated to single FY', () => {
    expect(result.financialYears[0].profit).toBe(result.profitsChargeableToCT);
  });
});

// ─────────────────────────────────────────────────────
// Scenario 13: Dormant company, zero everything
// ─────────────────────────────────────────────────────
describe('Scenario 13: Dormant company — zero turnover', () => {
  const filing = makeCT600Filing({ turnover: 0, expenses: 0 });
  filing.company.isDormant = true;
  const { result, boxes } = runFullPipeline(filing);

  it('zero across the board', () => {
    expect(result.profitLossPerAccounts).toBe(0);
    expect(result.profitsChargeableToCT).toBe(0);
    expect(result.corporationTax).toBe(0);
    expect(result.tradingLossCarriedForward).toBe(0);
  });

  it('all key boxes zero', () => {
    expect(boxes.box145).toBe(0);
    expect(boxes.box155).toBe(0);
    expect(boxes.box315).toBe(0);
    expect(boxes.box430).toBe(0);
    expect(boxes.box525).toBe(0);
  });
});

// ─────────────────────────────────────────────────────
// Scenario 14: Full pipeline — generated output is well-formed
// Run a typical filing through all generators and check
// the output doesn't contain obvious structural errors.
// ─────────────────────────────────────────────────────
describe('Scenario 14: Full pipeline structural checks', () => {
  const filing = makeCT600Filing({
    turnover: 35000,
    expenses: 20000,
    addBacks: { depreciation: 500, entertaining: 300 },
    nonTradingLoanIncome: 200,
    losses: { broughtForward: 2000, claimCurrentYearRelief: false },
  });
  const { criticalErrors, result, boxes, compIxbrl, acctIxbrl, ct600Xml } = runFullPipeline(filing);

  it('no validation errors', () => {
    expect(criticalErrors).toHaveLength(0);
  });

  it('computation iXBRL has matching open/close tags', () => {
    expect(compIxbrl).toContain('<html');
    expect(compIxbrl).toContain('</html>');
    expect(compIxbrl).toContain('<ix:header>');
    expect(compIxbrl).toContain('</ix:header>');
    const openIx = (compIxbrl.match(/<ix:nonFraction /g) || []).length;
    const closeIx = (compIxbrl.match(/<\/ix:nonFraction>/g) || []).length;
    expect(openIx).toBe(closeIx);
  });

  it('accounts iXBRL has matching open/close tags', () => {
    expect(acctIxbrl).toContain('<html');
    expect(acctIxbrl).toContain('</html>');
    const openIx = (acctIxbrl.match(/<ix:nonFraction /g) || []).length;
    const closeIx = (acctIxbrl.match(/<\/ix:nonFraction>/g) || []).length;
    expect(openIx).toBe(closeIx);
  });

  it('CT600 XML has GovTalk envelope structure', () => {
    expect(ct600Xml).toContain('<GovTalkMessage');
    expect(ct600Xml).toContain('</GovTalkMessage>');
    expect(ct600Xml).toContain('<Header>');
    expect(ct600Xml).toContain('<Body>');
    expect(ct600Xml).toContain('<IRenvelope');
    expect(ct600Xml).toContain('<CompanyTaxReturn');
    expect(ct600Xml).toContain('<Declaration>');
  });

  it('CT600 XML contains base64 attachments', () => {
    const b64Matches = ct600Xml.match(/<EncodedInlineXBRLDocument>([^<]+)<\/EncodedInlineXBRLDocument>/g);
    expect(b64Matches).not.toBeNull();
    expect(b64Matches!.length).toBe(2);

    const extractB64 = (s: string) => s.replace(/<\/?EncodedInlineXBRLDocument>/g, '');

    const decodedComp = Buffer.from(extractB64(b64Matches![0]), 'base64').toString('utf-8');
    expect(decodedComp).toContain('<html');
    expect(decodedComp).toContain('Corporation Tax Computation');

    const decodedAcct = Buffer.from(extractB64(b64Matches![1]), 'base64').toString('utf-8');
    expect(decodedAcct).toContain('<html');
    expect(decodedAcct).toContain('Statement of Financial Position');
  });

  it('IRmark is computed and not a placeholder', () => {
    const irmarkMatch = ct600Xml.match(/<IRmark Type="generic">([^<]+)<\/IRmark>/);
    expect(irmarkMatch).not.toBeNull();
    expect(irmarkMatch![1]).not.toBe('PLACEHOLDER');
    expect(irmarkMatch![1].length).toBeGreaterThan(20);
  });

  it('numbers are internally consistent', () => {
    expect(boxes.box315).toBe(result.profitsChargeableToCT);
    expect(boxes.box430).toBe(result.corporationTax);
    expect(boxes.box155).toBe(Math.max(0, result.taxAdjustedTradingProfit));
    expect(boxes.box780).toBe(result.tradingLossCarriedForward);
  });
});

// ─────────────────────────────────────────────────────
// Scenario 15: Four Two Strategy real-world filing
// Matches the actual test data for SC541815
// ─────────────────────────────────────────────────────
describe('Scenario 15: Four Two Strategy actual filing', () => {
  const filing = makeCT600Filing({
    turnover: 18000,
    expenses: 20434,
    addBacks: { depreciation: 637, charitableDonations: 20 },
    nonTradingLoanIncome: 317,
    losses: { broughtForward: 0, claimCurrentYearRelief: true },
  });
  filing.company.name = 'FOUR TWO STRATEGY LTD';
  filing.company.number = 'SC541815';

  const { result, boxes } = runFullPipeline(filing);

  it('loss per accounts', () => {
    expect(result.profitLossPerAccounts).toBe(-2434);
  });

  it('add-backs total', () => {
    expect(result.totalAddBacks).toBe(657);
  });

  it('adjusted trading loss', () => {
    expect(result.adjustedTradingProfit).toBe(-1777);
  });

  it('non-trading income flows through', () => {
    expect(result.totalProfitsBeforeReliefs).toBe(317);
  });

  it('s37 relief offsets all non-trading income', () => {
    expect(result.currentYearLossRelief).toBe(317);
    expect(result.profitsChargeableToCT).toBe(0);
  });

  it('trading loss carried forward = loss - relief used', () => {
    expect(result.tradingLossCarriedForward).toBe(1460);
  });

  it('zero CT', () => {
    expect(result.corporationTax).toBe(0);
    expect(boxes.box430).toBe(0);
  });
});
