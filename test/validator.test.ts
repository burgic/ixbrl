import { describe, it, expect } from 'vitest';
import { validateFiling, validateCT600Filing } from '../src/validator/validator.js';
import { sampleFiling } from './sample-data.js';
import type { Filing } from '../src/types/filing.js';
import type { CT600Filing } from '../src/ct600/types.js';

describe('validateFiling', () => {
  it('passes valid filing', () => {
    const errors = validateFiling(sampleFiling);
    const critical = errors.filter((e) => e.severity === 'error');
    expect(critical).toHaveLength(0);
  });

  it('catches missing company name', () => {
    const filing = { ...sampleFiling, company: { ...sampleFiling.company, name: '' } };
    const errors = validateFiling(filing);
    expect(errors.some((e) => e.field === 'company.name')).toBe(true);
  });

  it('catches invalid company number', () => {
    const filing = { ...sampleFiling, company: { ...sampleFiling.company, number: 'INVALID!' } };
    const errors = validateFiling(filing);
    expect(errors.some((e) => e.field === 'company.number')).toBe(true);
  });

  it('catches period start after end', () => {
    const filing = { ...sampleFiling, period: { name: '2025', startDate: '2025-12-31', endDate: '2025-01-01' } };
    const errors = validateFiling(filing);
    expect(errors.some((e) => e.field === 'period' && e.message.includes('before'))).toBe(true);
  });

  it('catches period exceeding 18 months', () => {
    const filing = { ...sampleFiling, period: { name: '2025', startDate: '2024-01-01', endDate: '2025-12-31' } };
    const errors = validateFiling(filing);
    expect(errors.some((e) => e.message.includes('18 months'))).toBe(true);
  });

  it('catches net assets != equity', () => {
    const filing: Filing = {
      ...sampleFiling,
      balanceSheet: {
        ...sampleFiling.balanceSheet,
        current: { ...sampleFiling.balanceSheet.current, netAssets: 100, equity: 200 },
      },
    };
    const errors = validateFiling(filing);
    expect(errors.some((e) => e.field === 'balanceSheet')).toBe(true);
  });

  it('catches no directors', () => {
    const filing = { ...sampleFiling, directors: [] };
    const errors = validateFiling(filing);
    expect(errors.some((e) => e.field === 'directors')).toBe(true);
  });
});

describe('validateCT600Filing', () => {
  const baseCT600: CT600Filing = {
    ...sampleFiling,
    profitAndLoss: {
      current: { turnover: 30000, grossProfit: 30000, administrativeExpenses: 25000, profitBeforeTax: 5000, profitAfterTax: 5000 },
      prior: { turnover: 20000, grossProfit: 20000, administrativeExpenses: 15000, profitBeforeTax: 5000, profitAfterTax: 5000 },
    },
    tax: {
      utr: '1234567890',
      returnType: 'new',
      addBacks: { depreciation: 0, entertaining: 0, charitableDonations: 0, finesAndPenalties: 0, otherDisallowable: 0 },
      capitalAllowances: { mainPoolBroughtForward: 0, additions: 0, aiaClaimAmount: 0, wdaRate: 0.18, disposals: 0 },
      losses: { broughtForward: 0, claimCurrentYearRelief: false },
      nonTradingLoanIncome: 0,
      qualifyingDonations: 0,
      associatedCompanies: 0,
      declarant: { name: 'Test', status: 'Director' },
      contact: { firstName: 'Test', surname: 'Director' },
      vendorId: '0000',
    },
  };

  it('passes valid CT600 filing', () => {
    const errors = validateCT600Filing(baseCT600);
    const critical = errors.filter((e) => e.severity === 'error');
    expect(critical).toHaveLength(0);
  });

  it('catches invalid UTR format', () => {
    const filing = { ...baseCT600, tax: { ...baseCT600.tax, utr: '123' } };
    const errors = validateCT600Filing(filing);
    expect(errors.some((e) => e.field === 'tax.utr' && e.severity === 'error')).toBe(true);
  });

  it('warns on placeholder UTR', () => {
    const filing = { ...baseCT600, tax: { ...baseCT600.tax, utr: '0000000000' } };
    const errors = validateCT600Filing(filing);
    expect(errors.some((e) => e.field === 'tax.utr' && e.severity === 'warning')).toBe(true);
  });

  it('catches missing P&L for CT600', () => {
    const { profitAndLoss, ...rest } = baseCT600;
    const filing = rest as CT600Filing;
    const errors = validateCT600Filing(filing);
    expect(errors.some((e) => e.field === 'profitAndLoss')).toBe(true);
  });

  it('catches CT600 period exceeding 12 months', () => {
    const filing = { ...baseCT600, period: { name: '2025', startDate: '2024-01-01', endDate: '2025-06-30' } };
    const errors = validateCT600Filing(filing);
    expect(errors.some((e) => e.message.includes('12 months'))).toBe(true);
  });
});
