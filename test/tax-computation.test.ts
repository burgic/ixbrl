import { describe, it, expect } from 'vitest';
import { computeTax, computeCT600Boxes } from '../src/ct600/tax-computation.js';
import type { CT600Filing } from '../src/ct600/types.js';

function makeFiling(overrides: Partial<CT600Filing> = {}): CT600Filing {
  return {
    company: {
      name: 'TEST LTD',
      number: 'SC000001',
      entityScheme: 'http://www.companieshouse.gov.uk/',
      formation: { country: 'scotland', date: '2020-01-01', form: 'private-limited-company' },
      jurisdiction: 'Scotland',
      activities: 'Testing',
      sicCodes: ['62020'],
      isDormant: false,
      address: { line1: '1 Test St', city: 'Glasgow', postcode: 'G1 1AA', country: 'UK' },
    },
    period: { name: '2025', startDate: '2024-09-01', endDate: '2025-08-31' },
    priorPeriod: { name: '2024', startDate: '2023-09-01', endDate: '2024-08-31' },
    directors: [{ name: 'Test Director' }],
    signing: { date: '2025-11-01', signatoryDirectorIndex: 0 },
    balanceSheet: {
      current: { cashAtBank: 10000, currentAssets: 10000, netCurrentAssets: 10000, totalAssetsLessCurrentLiabilities: 10000, netAssets: 10000, shareCapital: 100, profitAndLossAccount: 9900, equity: 10000 },
      prior: { cashAtBank: 8000, currentAssets: 8000, netCurrentAssets: 8000, totalAssetsLessCurrentLiabilities: 8000, netAssets: 8000, shareCapital: 100, profitAndLossAccount: 7900, equity: 8000 },
    },
    profitAndLoss: {
      current: { turnover: 30000, grossProfit: 30000, administrativeExpenses: 25000, profitBeforeTax: 5000, tax: 0, profitAfterTax: 5000 },
      prior: { turnover: 20000, grossProfit: 20000, administrativeExpenses: 15000, profitBeforeTax: 5000, tax: 950, profitAfterTax: 4050 },
    },
    notes: { employeesAverage: { current: 1, prior: 1 } },
    publishPnL: false,
    softwareName: 'test',
    softwareVersion: '1.0.0',
    tax: {
      utr: '1234567890',
      returnType: 'new',
      addBacks: { depreciation: 0, entertaining: 0, charitableDonations: 0, finesAndPenalties: 0, otherDisallowable: 0 },
      capitalAllowances: { mainPoolBroughtForward: 0, additions: 0, aiaClaimAmount: 0, wdaRate: 0.18, disposals: 0 },
      losses: { broughtForward: 0, claimCurrentYearRelief: false },
      nonTradingLoanIncome: 0,
      qualifyingDonations: 0,
      associatedCompanies: 0,
      declarant: { name: 'Test Director', status: 'Director' },
      contact: { firstName: 'Test', surname: 'Director' },
      vendorId: '0000',
    },
    ...overrides,
  };
}

describe('computeTax', () => {
  it('computes basic profitable period', () => {
    const filing = makeFiling();
    const result = computeTax(filing);

    expect(result.profitLossPerAccounts).toBe(5000);
    expect(result.totalAddBacks).toBe(0);
    expect(result.taxAdjustedTradingProfit).toBe(5000);
    expect(result.profitsChargeableToCT).toBe(5000);
    expect(result.corporationTax).toBeGreaterThan(0);
    expect(result.tradingLossCarriedForward).toBe(0);
  });

  it('applies small profits rate at 19% for profits under £50k', () => {
    const filing = makeFiling();
    const result = computeTax(filing);

    expect(result.profitsChargeableToCT).toBe(5000);
    for (const fy of result.financialYears) {
      expect(fy.rate).toBe(0.19);
    }
    expect(result.corporationTax).toBe(950);
  });

  it('handles add-backs correctly', () => {
    const filing = makeFiling();
    filing.tax.addBacks = {
      depreciation: 500,
      entertaining: 200,
      charitableDonations: 100,
      finesAndPenalties: 50,
      otherDisallowable: 150,
    };
    const result = computeTax(filing);

    expect(result.totalAddBacks).toBe(1000);
    expect(result.adjustedTradingProfit).toBe(6000);
  });

  it('handles loss-making period with s37 relief', () => {
    const filing = makeFiling();
    filing.profitAndLoss!.current.profitBeforeTax = -3000;
    filing.tax.nonTradingLoanIncome = 500;
    filing.tax.losses.claimCurrentYearRelief = true;

    const result = computeTax(filing);

    expect(result.profitLossPerAccounts).toBe(-3000);
    expect(result.taxAdjustedTradingProfit).toBe(-3000);
    expect(result.totalProfitsBeforeReliefs).toBe(500);
    expect(result.currentYearLossRelief).toBe(500);
    expect(result.profitsChargeableToCT).toBe(0);
    expect(result.tradingLossCarriedForward).toBe(2500);
  });

  it('uses losses brought forward', () => {
    const filing = makeFiling();
    filing.tax.losses.broughtForward = 2000;

    const result = computeTax(filing);

    expect(result.lossesBroughtForward).toBe(2000);
    expect(result.lossesUsed).toBe(2000);
    expect(result.lossesCarriedForward).toBe(0);
    expect(result.profitsChargeableToCT).toBe(3000);
  });

  it('caps losses b/f at available profits', () => {
    const filing = makeFiling();
    filing.tax.losses.broughtForward = 99999;

    const result = computeTax(filing);

    expect(result.lossesUsed).toBe(5000);
    expect(result.lossesCarriedForward).toBe(94999);
    expect(result.profitsChargeableToCT).toBe(0);
  });

  it('computes capital allowances', () => {
    const filing = makeFiling();
    filing.tax.capitalAllowances = {
      mainPoolBroughtForward: 5000,
      additions: 2000,
      aiaClaimAmount: 2000,
      wdaRate: 0.18,
      disposals: 0,
    };

    const result = computeTax(filing);

    expect(result.capitalAllowances.aiaAmount).toBe(2000);
    expect(result.capitalAllowances.balanceForWDA).toBe(5000);
    expect(result.capitalAllowances.wdaAmount).toBe(900);
    expect(result.capitalAllowances.totalAllowances).toBe(2900);
    expect(result.capitalAllowances.poolCarriedForward).toBe(4100);
  });

  it('handles qualifying charitable donations', () => {
    const filing = makeFiling();
    filing.tax.qualifyingDonations = 1000;

    const result = computeTax(filing);

    expect(result.qualifyingDonations).toBe(1000);
    expect(result.profitsChargeableToCT).toBe(4000);
  });

  it('splits across financial years correctly', () => {
    const filing = makeFiling();
    const result = computeTax(filing);

    const totalDays = result.financialYears.reduce((sum, fy) => sum + fy.days, 0);
    expect(totalDays).toBe(365);
    expect(result.financialYears).toHaveLength(2);
    expect(result.financialYears[0].year).toBe(2024);
    expect(result.financialYears[1].year).toBe(2025);
    expect(result.financialYears[0].days).toBe(212);
    expect(result.financialYears[1].days).toBe(153);
  });

  it('handles single financial year period', () => {
    const filing = makeFiling();
    filing.period = { name: '2025', startDate: '2025-04-01', endDate: '2026-03-31' };

    const result = computeTax(filing);

    expect(result.financialYears).toHaveLength(1);
    expect(result.financialYears[0].year).toBe(2025);
    expect(result.financialYears[0].days).toBe(365);
  });

  it('zero profit produces zero tax', () => {
    const filing = makeFiling();
    filing.profitAndLoss!.current.profitBeforeTax = 0;

    const result = computeTax(filing);

    expect(result.corporationTax).toBe(0);
    expect(result.tradingLossCarriedForward).toBe(0);
  });
});

describe('computeCT600Boxes', () => {
  it('sets box510 to taxAlreadyPaid and box525 to net payable', () => {
    const filing = makeFiling();
    filing.tax.taxAlreadyPaid = 400;
    const result = computeTax(filing);
    const boxes = computeCT600Boxes(filing, result);

    expect(boxes.box510).toBe(400);
    expect(boxes.box525).toBe(Math.max(0, result.netCorporationTax - 400));
  });

  it('box165 is never negative', () => {
    const filing = makeFiling();
    filing.tax.losses.broughtForward = 99999;
    const result = computeTax(filing);
    const boxes = computeCT600Boxes(filing, result);

    expect(boxes.box165).toBeGreaterThanOrEqual(0);
  });

  it('box160 does not exceed box155', () => {
    const filing = makeFiling();
    filing.tax.losses.broughtForward = 99999;
    const result = computeTax(filing);
    const boxes = computeCT600Boxes(filing, result);

    expect(boxes.box160).toBeLessThanOrEqual(boxes.box155);
  });
});
