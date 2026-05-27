import { describe, it, expect } from 'vitest';
import { computeTax, computeCT600Boxes } from '../src/ct600/tax-computation.js';
import { generateComputationIxbrl } from '../src/ct600/computation-ixbrl.js';
import { buildCT600Xml } from '../src/ct600/ct600-xml.js';
import { validateCT600Filing } from '../src/validator/validator.js';
import { sampleFiling } from './sample-data.js';
import type { CT600Filing } from '../src/ct600/types.js';

function makeFiling(overrides: {
  turnover?: number;
  profitBeforeTax?: number;
  rdScheme?: 'merged' | 'eris';
  qualifyingExpenditure?: number;
  totalExpenditure?: number;
  payeNicLiability?: number;
  losses?: { broughtForward: number; claimCurrentYearRelief: boolean };
}): CT600Filing {
  const pbt = overrides.profitBeforeTax ?? 100000;
  return {
    ...sampleFiling,
    profitAndLoss: {
      current: {
        turnover: overrides.turnover ?? 200000,
        grossProfit: overrides.turnover ?? 200000,
        administrativeExpenses: (overrides.turnover ?? 200000) - pbt,
        profitBeforeTax: pbt,
        profitAfterTax: pbt,
      },
    },
    tax: {
      utr: '1234567890',
      returnType: 'new',
      addBacks: { depreciation: 0, entertaining: 0, charitableDonations: 0, finesAndPenalties: 0, otherDisallowable: 0 },
      capitalAllowances: { mainPoolBroughtForward: 0, additions: 0, aiaClaimAmount: 0, wdaRate: 0.18, disposals: 0 },
      losses: overrides.losses ?? { broughtForward: 0, claimCurrentYearRelief: false },
      rdClaim: {
        scheme: overrides.rdScheme ?? 'merged',
        qualifyingExpenditure: overrides.qualifyingExpenditure ?? 50000,
        totalExpenditure: overrides.totalExpenditure,
        payeNicLiability: overrides.payeNicLiability,
      },
      nonTradingLoanIncome: 0,
      qualifyingDonations: 0,
      associatedCompanies: 0,
      declarant: { name: 'Test Person', status: 'Director' },
      contact: { firstName: 'Test', surname: 'Person' },
      vendorId: '0000',
    },
  };
}

// ═══════════════════════════════════════════════════════
// Merged scheme — profitable company
// ═══════════════════════════════════════════════════════
describe('Merged scheme — profitable company', () => {
  const filing = makeFiling({ profitBeforeTax: 100000, qualifyingExpenditure: 50000 });
  const result = computeTax(filing);

  it('computes 20% credit', () => {
    expect(result.rd).toBeDefined();
    expect(result.rd!.scheme).toBe('merged');
    expect(result.rd!.creditAmount).toBe(10000);
  });

  it('sets credit off against CT', () => {
    expect(result.rd!.creditSetOffAgainstCT).toBeLessThanOrEqual(result.corporationTax);
    expect(result.rd!.creditSetOffAgainstCT).toBe(10000);
  });

  it('reduces net CT by credit amount', () => {
    expect(result.netCorporationTax).toBe(result.corporationTax - 10000);
  });

  it('has no payable credit when fully set off', () => {
    expect(result.rd!.payableCredit).toBe(0);
  });

  it('net benefit equals credit set off', () => {
    expect(result.rd!.netBenefit).toBe(10000);
  });
});

// ═══════════════════════════════════════════════════════
// Merged scheme — credit exceeds CT liability
// ═══════════════════════════════════════════════════════
describe('Merged scheme — credit exceeds CT liability', () => {
  // Small profit = small CT, large R&D spend
  const filing = makeFiling({
    profitBeforeTax: 5000,
    qualifyingExpenditure: 40000,
    payeNicLiability: 15000,
  });
  const result = computeTax(filing);

  it('credit is 20% of QE', () => {
    expect(result.rd!.creditAmount).toBe(8000);
  });

  it('set-off is capped at CT liability', () => {
    expect(result.rd!.creditSetOffAgainstCT).toBe(result.corporationTax);
  });

  it('excess credit exists', () => {
    expect(result.rd!.excessCredit).toBeGreaterThan(0);
    expect(result.rd!.excessCredit).toBeCloseTo(8000 - result.corporationTax, 2);
  });

  it('payable credit capped at PAYE/NIC liability', () => {
    expect(result.rd!.payableCredit).toBeLessThanOrEqual(15000);
    expect(result.rd!.payableCredit).toBe(Math.min(result.rd!.excessCredit!, 15000));
  });

  it('net CT is zero', () => {
    expect(result.netCorporationTax).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════
// Merged scheme — no PAYE/NIC cap (unlimited payable)
// ═══════════════════════════════════════════════════════
describe('Merged scheme — no PAYE/NIC cap specified', () => {
  const filing = makeFiling({
    profitBeforeTax: 5000,
    qualifyingExpenditure: 40000,
  });
  const result = computeTax(filing);

  it('full excess credit is payable when no cap specified', () => {
    expect(result.rd!.payableCredit).toBe(result.rd!.excessCredit);
  });
});

// ═══════════════════════════════════════════════════════
// Merged scheme — zero QE
// ═══════════════════════════════════════════════════════
describe('Merged scheme — zero qualifying expenditure', () => {
  const filing = makeFiling({ qualifyingExpenditure: 0 });
  const result = computeTax(filing);

  it('credit is zero', () => {
    expect(result.rd!.creditAmount).toBe(0);
  });

  it('no effect on net CT', () => {
    expect(result.netCorporationTax).toBe(result.corporationTax);
  });
});

// ═══════════════════════════════════════════════════════
// ERIS — loss-making R&D-intensive company
// ═══════════════════════════════════════════════════════
describe('ERIS — loss-making R&D-intensive company', () => {
  const filing = makeFiling({
    rdScheme: 'eris',
    profitBeforeTax: -10000,
    qualifyingExpenditure: 80000,
    totalExpenditure: 100000,
  });
  const result = computeTax(filing);

  it('scheme is ERIS', () => {
    expect(result.rd!.scheme).toBe('eris');
  });

  it('R&D intensity ratio is correct', () => {
    expect(result.rd!.rdIntensityRatio).toBe(0.8);
  });

  it('additional deduction is 86% of QE', () => {
    expect(result.rd!.additionalDeduction).toBe(68800);
  });

  it('additional deduction increases trading loss', () => {
    // Loss per accounts: -10000, ERIS deduction: -68800
    // taxAdjustedTradingProfit = -10000 - 68800 = -78800
    expect(result.taxAdjustedTradingProfit).toBe(-78800);
  });

  it('surrenderable amount is the enhanced loss', () => {
    expect(result.rd!.surrenderableAmount).toBe(78800);
  });

  it('payable credit at 14.5%', () => {
    expect(result.rd!.payableCreditRate).toBe(0.145);
    expect(result.rd!.payableCreditAmount).toBe(Math.round(78800 * 0.145 * 100) / 100);
  });

  it('no CT payable', () => {
    expect(result.corporationTax).toBe(0);
    expect(result.netCorporationTax).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════
// ERIS — profitable company (deduction reduces profit)
// ═══════════════════════════════════════════════════════
describe('ERIS — profitable company with large R&D spend', () => {
  // Profit before ERIS deduction, but ERIS creates a loss
  const filing = makeFiling({
    rdScheme: 'eris',
    profitBeforeTax: 30000,
    qualifyingExpenditure: 60000,
    totalExpenditure: 100000,
  });
  const result = computeTax(filing);

  it('additional deduction creates a trading loss', () => {
    // profit: 30000, deduction: 60000 * 0.86 = 51600
    // taxAdjustedTradingProfit = 30000 - 51600 = -21600
    expect(result.taxAdjustedTradingProfit).toBe(-21600);
  });

  it('surrenderable amount equals the loss', () => {
    expect(result.rd!.surrenderableAmount).toBe(21600);
  });

  it('payable credit computed on surrenderable amount', () => {
    expect(result.rd!.payableCreditAmount).toBe(Math.round(21600 * 0.145 * 100) / 100);
  });
});

// ═══════════════════════════════════════════════════════
// ERIS — profitable after deduction (no payable credit)
// ═══════════════════════════════════════════════════════
describe('ERIS — still profitable after deduction', () => {
  const filing = makeFiling({
    rdScheme: 'eris',
    profitBeforeTax: 100000,
    qualifyingExpenditure: 40000,
    totalExpenditure: 100000,
  });
  const result = computeTax(filing);

  it('deduction reduces but does not eliminate profit', () => {
    // profit: 100000, deduction: 40000 * 0.86 = 34400
    // taxAdjustedTradingProfit = 100000 - 34400 = 65600
    expect(result.taxAdjustedTradingProfit).toBe(65600);
  });

  it('no surrenderable loss means no payable credit', () => {
    expect(result.rd!.surrenderableAmount).toBe(0);
    expect(result.rd!.payableCreditAmount).toBe(0);
  });

  it('CT is reduced by lower profits', () => {
    expect(result.profitsChargeableToCT).toBe(65600);
    expect(result.corporationTax).toBeGreaterThan(0);
  });
});

// ═══════════════════════════════════════════════════════
// CT600 Boxes — merged scheme
// ═══════════════════════════════════════════════════════
describe('CT600 boxes — merged scheme', () => {
  const filing = makeFiling({ profitBeforeTax: 100000, qualifyingExpenditure: 50000 });
  const result = computeTax(filing);
  const boxes = computeCT600Boxes(filing, result);

  it('box530 is credit amount', () => {
    expect(boxes.box530).toBe(10000);
  });

  it('box535 is credit set off', () => {
    expect(boxes.box535).toBe(10000);
  });

  it('box540 is not set when no payable credit', () => {
    expect(boxes.box540).toBeUndefined();
  });

  it('box440 reflects reduced net CT', () => {
    expect(boxes.box440).toBe(result.netCorporationTax);
    expect(boxes.box440).toBeLessThan(boxes.box430);
  });
});

// ═══════════════════════════════════════════════════════
// CT600 Boxes — ERIS
// ═══════════════════════════════════════════════════════
describe('CT600 boxes — ERIS', () => {
  const filing = makeFiling({
    rdScheme: 'eris',
    profitBeforeTax: -10000,
    qualifyingExpenditure: 80000,
    totalExpenditure: 100000,
  });
  const result = computeTax(filing);
  const boxes = computeCT600Boxes(filing, result);

  it('box660 is additional deduction', () => {
    expect(boxes.box660).toBe(68800);
  });

  it('box665 is payable credit', () => {
    expect(boxes.box665).toBeGreaterThan(0);
    expect(boxes.box665).toBe(result.rd!.payableCreditAmount);
  });

  it('merged scheme boxes are not set', () => {
    expect(boxes.box530).toBeUndefined();
    expect(boxes.box535).toBeUndefined();
  });
});

// ═══════════════════════════════════════════════════════
// Computation iXBRL — merged scheme
// ═══════════════════════════════════════════════════════
describe('Computation iXBRL — merged R&D', () => {
  const filing = makeFiling({ profitBeforeTax: 100000, qualifyingExpenditure: 50000 });
  const result = computeTax(filing);
  const ixbrl = generateComputationIxbrl(filing, result);

  it('contains R&D section header', () => {
    expect(ixbrl).toContain('R&amp;D Tax Relief');
  });

  it('contains R&D expenditure credit fact', () => {
    expect(ixbrl).toContain('ct-comp:RDExpenditureCredit');
  });

  it('contains credit set-off fact', () => {
    expect(ixbrl).toContain('ct-comp:RDExpenditureCreditSetAgainstCT');
  });

  it('shows credit rate', () => {
    expect(ixbrl).toContain('20%');
  });
});

// ═══════════════════════════════════════════════════════
// Computation iXBRL — ERIS
// ═══════════════════════════════════════════════════════
describe('Computation iXBRL — ERIS R&D', () => {
  const filing = makeFiling({
    rdScheme: 'eris',
    profitBeforeTax: -10000,
    qualifyingExpenditure: 80000,
    totalExpenditure: 100000,
  });
  const result = computeTax(filing);
  const ixbrl = generateComputationIxbrl(filing, result);

  it('contains ERIS deduction fact', () => {
    expect(ixbrl).toContain('ct-comp:RDEnhancedExpenditure');
  });

  it('contains payable credit fact', () => {
    expect(ixbrl).toContain('ct-comp:RDPayableTaxCredit');
  });

  it('shows intensity ratio', () => {
    expect(ixbrl).toContain('80.0%');
  });

  it('shows 86% deduction rate', () => {
    expect(ixbrl).toContain('86%');
  });
});

// ═══════════════════════════════════════════════════════
// CT600 XML — R&D elements
// ═══════════════════════════════════════════════════════
describe('CT600 XML — R&D elements', () => {
  it('merged scheme includes RDRelief section', () => {
    const filing = makeFiling({ profitBeforeTax: 100000, qualifyingExpenditure: 50000 });
    const result = computeTax(filing);
    const boxes = computeCT600Boxes(filing, result);
    const compIxbrl = generateComputationIxbrl(filing, result);
    const xml = buildCT600Xml(filing, boxes, result, compIxbrl, undefined, true);

    expect(xml).toContain('<RDRelief>');
    expect(xml).toContain('<RDExpenditureCredit>10000.00</RDExpenditureCredit>');
    expect(xml).toContain('<RDCreditSetAgainstCT>10000.00</RDCreditSetAgainstCT>');
    expect(xml).not.toContain('<RDPayableCredit>');
  });

  it('ERIS includes enhanced expenditure in RDRelief', () => {
    const filing = makeFiling({
      rdScheme: 'eris',
      profitBeforeTax: -10000,
      qualifyingExpenditure: 80000,
      totalExpenditure: 100000,
    });
    const result = computeTax(filing);
    const boxes = computeCT600Boxes(filing, result);
    const compIxbrl = generateComputationIxbrl(filing, result);
    const xml = buildCT600Xml(filing, boxes, result, compIxbrl, undefined, true);

    expect(xml).toContain('<RDRelief>');
    expect(xml).toContain('<RDEnhancedExpenditure>68800.00</RDEnhancedExpenditure>');
    expect(xml).toContain('<RDPayableTaxCredit>');
  });

  it('no RDRelief section when no R&D claim', () => {
    const filing: CT600Filing = {
      ...sampleFiling,
      profitAndLoss: {
        current: { turnover: 100000, grossProfit: 100000, administrativeExpenses: 60000, profitBeforeTax: 40000, profitAfterTax: 40000 },
      },
      tax: {
        utr: '1234567890', returnType: 'new',
        addBacks: { depreciation: 0, entertaining: 0, charitableDonations: 0, finesAndPenalties: 0, otherDisallowable: 0 },
        capitalAllowances: { mainPoolBroughtForward: 0, additions: 0, aiaClaimAmount: 0, wdaRate: 0.18, disposals: 0 },
        losses: { broughtForward: 0, claimCurrentYearRelief: false },
        nonTradingLoanIncome: 0, qualifyingDonations: 0, associatedCompanies: 0,
        declarant: { name: 'Test', status: 'Director' },
        contact: { firstName: 'Test', surname: 'Person' },
        vendorId: '0000',
      },
    };
    const result = computeTax(filing);
    const boxes = computeCT600Boxes(filing, result);
    const compIxbrl = generateComputationIxbrl(filing, result);
    const xml = buildCT600Xml(filing, boxes, result, compIxbrl, undefined, true);

    expect(xml).not.toContain('<RDRelief>');
  });
});

// ═══════════════════════════════════════════════════════
// Validation — R&D
// ═══════════════════════════════════════════════════════
describe('Validation — R&D claims', () => {
  it('rejects negative qualifying expenditure', () => {
    const filing = makeFiling({ qualifyingExpenditure: -1000 });
    const errors = validateCT600Filing(filing);
    expect(errors.some(e => e.field === 'tax.rdClaim.qualifyingExpenditure')).toBe(true);
  });

  it('ERIS requires totalExpenditure', () => {
    const filing = makeFiling({
      rdScheme: 'eris',
      qualifyingExpenditure: 50000,
    });
    const errors = validateCT600Filing(filing);
    expect(errors.some(e => e.field === 'tax.rdClaim.totalExpenditure')).toBe(true);
  });

  it('ERIS rejects below 30% intensity', () => {
    const filing = makeFiling({
      rdScheme: 'eris',
      qualifyingExpenditure: 20000,
      totalExpenditure: 100000,
    });
    const errors = validateCT600Filing(filing);
    expect(errors.some(e => e.field === 'tax.rdClaim' && e.message.includes('30%'))).toBe(true);
  });

  it('ERIS accepts exactly 30% intensity', () => {
    const filing = makeFiling({
      rdScheme: 'eris',
      qualifyingExpenditure: 30000,
      totalExpenditure: 100000,
    });
    const errors = validateCT600Filing(filing);
    expect(errors.some(e => e.field === 'tax.rdClaim' && e.message.includes('30%'))).toBe(false);
  });

  it('warns when component breakdown does not match total', () => {
    const filing = makeFiling({ qualifyingExpenditure: 50000 });
    filing.tax.rdClaim!.staffCosts = 30000;
    filing.tax.rdClaim!.consumables = 10000;
    // Sum = 40000, but QE = 50000
    const errors = validateCT600Filing(filing);
    expect(errors.some(e => e.field === 'tax.rdClaim' && e.severity === 'warning')).toBe(true);
  });

  it('no warning when components match total', () => {
    const filing = makeFiling({ qualifyingExpenditure: 50000 });
    filing.tax.rdClaim!.staffCosts = 30000;
    filing.tax.rdClaim!.consumables = 20000;
    const errors = validateCT600Filing(filing);
    expect(errors.some(e => e.field === 'tax.rdClaim' && e.severity === 'warning')).toBe(false);
  });

  it('rejects negative PAYE/NIC liability', () => {
    const filing = makeFiling({ qualifyingExpenditure: 50000, payeNicLiability: -1000 });
    const errors = validateCT600Filing(filing);
    expect(errors.some(e => e.field === 'tax.rdClaim.payeNicLiability')).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════
// No R&D claim — no impact
// ═══════════════════════════════════════════════════════
describe('No R&D claim', () => {
  const filing: CT600Filing = {
    ...sampleFiling,
    profitAndLoss: {
      current: { turnover: 100000, grossProfit: 100000, administrativeExpenses: 60000, profitBeforeTax: 40000, profitAfterTax: 40000 },
    },
    tax: {
      utr: '1234567890', returnType: 'new',
      addBacks: { depreciation: 0, entertaining: 0, charitableDonations: 0, finesAndPenalties: 0, otherDisallowable: 0 },
      capitalAllowances: { mainPoolBroughtForward: 0, additions: 0, aiaClaimAmount: 0, wdaRate: 0.18, disposals: 0 },
      losses: { broughtForward: 0, claimCurrentYearRelief: false },
      nonTradingLoanIncome: 0, qualifyingDonations: 0, associatedCompanies: 0,
      declarant: { name: 'Test', status: 'Director' },
      contact: { firstName: 'Test', surname: 'Person' },
      vendorId: '0000',
    },
  };
  const result = computeTax(filing);

  it('rd result is undefined', () => {
    expect(result.rd).toBeUndefined();
  });

  it('net CT equals gross CT', () => {
    expect(result.netCorporationTax).toBe(result.corporationTax);
  });
});

// ═══════════════════════════════════════════════════════
// Merged scheme with losses interaction
// ═══════════════════════════════════════════════════════
describe('Merged scheme with losses', () => {
  const filing = makeFiling({
    profitBeforeTax: 100000,
    qualifyingExpenditure: 50000,
    losses: { broughtForward: 30000, claimCurrentYearRelief: false },
  });
  const result = computeTax(filing);

  it('losses reduce profits before CT', () => {
    expect(result.lossesUsed).toBe(30000);
    expect(result.profitsChargeableToCT).toBe(70000);
  });

  it('R&D credit is still 20% of QE', () => {
    expect(result.rd!.creditAmount).toBe(10000);
  });

  it('credit set off against reduced CT', () => {
    expect(result.rd!.creditSetOffAgainstCT).toBeLessThanOrEqual(result.corporationTax);
  });
});
