import type {
  CT600Filing,
  TaxComputationResult,
  CapitalAllowancesComputed,
  RDComputationResult,
  FinancialYearSplit,
  CT600Boxes,
  RDClaimInput,
} from './types.js';

interface CTRate {
  smallProfitsRate: number;
  mainRate: number;
  smallProfitsLimit: number;
  marginalReliefUpperLimit: number;
  marginalReliefFraction: number;
}

const CT_RATES: Record<number, CTRate> = {
  2023: {
    smallProfitsRate: 0.19,
    mainRate: 0.25,
    smallProfitsLimit: 50000,
    marginalReliefUpperLimit: 250000,
    marginalReliefFraction: 3 / 200,
  },
  2024: {
    smallProfitsRate: 0.19,
    mainRate: 0.25,
    smallProfitsLimit: 50000,
    marginalReliefUpperLimit: 250000,
    marginalReliefFraction: 3 / 200,
  },
  2025: {
    smallProfitsRate: 0.19,
    mainRate: 0.25,
    smallProfitsLimit: 50000,
    marginalReliefUpperLimit: 250000,
    marginalReliefFraction: 3 / 200,
  },
};

function getCTRate(financialYear: number): CTRate {
  return CT_RATES[financialYear] ?? CT_RATES[2025];
}

function daysInYear(year: number): number {
  return (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) ? 366 : 365;
}

function financialYearForDate(date: Date): number {
  return date.getMonth() < 3 ? date.getFullYear() - 1 : date.getFullYear();
}

function daysBetweenInclusive(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

function splitByFinancialYear(startDate: string, endDate: string): Array<{ year: number; days: number }> {
  const start = new Date(startDate + 'T00:00:00');
  const end = new Date(endDate + 'T00:00:00');

  const fyStart = financialYearForDate(start);
  const fyEnd = financialYearForDate(end);

  if (fyStart === fyEnd) {
    return [{ year: fyStart, days: daysBetweenInclusive(start, end) }];
  }

  const results: Array<{ year: number; days: number }> = [];
  let current = start;

  for (let fy = fyStart; fy <= fyEnd; fy++) {
    const fyBoundaryEnd = new Date(`${fy + 1}-03-31T00:00:00`);
    const segmentEnd = fy === fyEnd ? end : fyBoundaryEnd;
    results.push({ year: fy, days: daysBetweenInclusive(current, segmentEnd) });
    if (fy < fyEnd) {
      current = new Date(`${fy + 1}-04-01T00:00:00`);
    }
  }

  return results;
}

function computeCapitalAllowances(
  input: CT600Filing['tax']['capitalAllowances'],
): CapitalAllowancesComputed {
  const poolAfterAdditions = input.mainPoolBroughtForward + input.additions;
  const poolAfterDisposals = Math.max(0, poolAfterAdditions - input.disposals);

  const aiaAmount = Math.min(input.aiaClaimAmount, input.additions);
  const balanceForWDA = Math.max(0, poolAfterDisposals - aiaAmount);

  const wdaAmount = Math.round(balanceForWDA * input.wdaRate * 100) / 100;
  const totalAllowances = aiaAmount + wdaAmount;
  const poolCarriedForward = Math.max(0, balanceForWDA - wdaAmount);

  return {
    mainPoolBroughtForward: input.mainPoolBroughtForward,
    additions: input.additions,
    disposals: input.disposals,
    aiaAmount,
    balanceForWDA,
    wdaRate: input.wdaRate,
    wdaAmount,
    totalAllowances,
    poolCarriedForward,
  };
}

function computeTaxForYear(
  profit: number,
  rate: CTRate,
  associatedCompanies: number,
  fyDays: number,
  totalDays: number,
): { tax: number; marginalRelief: number } {
  if (profit <= 0) return { tax: 0, marginalRelief: 0 };

  const divisor = associatedCompanies + 1;
  const daysProportion = fyDays / totalDays;
  const lowerLimit = (rate.smallProfitsLimit / divisor) * daysProportion;
  const upperLimit = (rate.marginalReliefUpperLimit / divisor) * daysProportion;

  if (profit <= lowerLimit) {
    return { tax: Math.round(profit * rate.smallProfitsRate * 100) / 100, marginalRelief: 0 };
  }

  if (profit >= upperLimit) {
    return { tax: Math.round(profit * rate.mainRate * 100) / 100, marginalRelief: 0 };
  }

  const mainTax = profit * rate.mainRate;
  const marginalRelief = rate.marginalReliefFraction * (upperLimit - profit);
  const tax = Math.round((mainTax - marginalRelief) * 100) / 100;

  return { tax, marginalRelief: Math.round(marginalRelief * 100) / 100 };
}

const MERGED_CREDIT_RATE = 0.20;
const ERIS_ADDITIONAL_DEDUCTION_RATE = 0.86;
const ERIS_PAYABLE_CREDIT_RATE = 0.145;

function computeRD(
  rdInput: RDClaimInput,
  taxAdjustedTradingProfit: number,
  corporationTax: number,
): RDComputationResult {
  const qe = rdInput.qualifyingExpenditure;

  if (rdInput.scheme === 'eris') {
    const totalExp = rdInput.totalExpenditure ?? 0;
    const rdIntensityRatio = totalExp > 0 ? qe / totalExp : 0;
    const additionalDeduction = Math.round(qe * ERIS_ADDITIONAL_DEDUCTION_RATE * 100) / 100;
    const enhancedLoss = taxAdjustedTradingProfit - additionalDeduction;
    const surrenderableAmount = Math.max(0, Math.abs(Math.min(0, enhancedLoss)));
    const payableCreditAmount = Math.round(surrenderableAmount * ERIS_PAYABLE_CREDIT_RATE * 100) / 100;

    return {
      scheme: 'eris',
      qualifyingExpenditure: qe,
      additionalDeductionRate: ERIS_ADDITIONAL_DEDUCTION_RATE,
      additionalDeduction,
      enhancedLoss: Math.min(0, enhancedLoss),
      surrenderableAmount,
      payableCreditRate: ERIS_PAYABLE_CREDIT_RATE,
      payableCreditAmount,
      rdIntensityRatio: Math.round(rdIntensityRatio * 10000) / 10000,
      netBenefit: additionalDeduction + payableCreditAmount,
    };
  }

  // Merged scheme
  const creditAmount = Math.round(qe * MERGED_CREDIT_RATE * 100) / 100;
  const creditSetOffAgainstCT = Math.min(creditAmount, corporationTax);
  const excessCredit = Math.round((creditAmount - creditSetOffAgainstCT) * 100) / 100;

  const payeNicCap = rdInput.payeNicLiability ?? Infinity;
  const payableCredit = Math.round(Math.min(excessCredit, payeNicCap) * 100) / 100;
  const creditSurrendered = excessCredit - payableCredit;

  return {
    scheme: 'merged',
    qualifyingExpenditure: qe,
    creditRate: MERGED_CREDIT_RATE,
    creditAmount,
    creditSetOffAgainstCT,
    excessCredit,
    payeNicCap: rdInput.payeNicLiability,
    payableCredit,
    creditSurrendered: Math.round(creditSurrendered * 100) / 100,
    netBenefit: creditSetOffAgainstCT + payableCredit,
  };
}

export function computeTax(filing: CT600Filing): TaxComputationResult {
  const pnl = filing.profitAndLoss;
  const profitLossPerAccounts = pnl
    ? (pnl.current.profitBeforeTax ?? pnl.current.profitAfterTax ?? 0)
    : 0;

  const addBacks = filing.tax.addBacks;
  const totalAddBacks =
    addBacks.depreciation +
    addBacks.entertaining +
    addBacks.charitableDonations +
    addBacks.finesAndPenalties +
    addBacks.otherDisallowable;

  const adjustedTradingProfit = profitLossPerAccounts + totalAddBacks;

  const ca = computeCapitalAllowances(filing.tax.capitalAllowances);
  let taxAdjustedTradingProfit = adjustedTradingProfit - ca.totalAllowances;

  // ERIS: additional deduction reduces trading profit before loss/relief calculations
  const rdInput = filing.tax.rdClaim;
  const preRDTradingProfit = taxAdjustedTradingProfit;
  let erisDeduction = 0;
  if (rdInput && rdInput.scheme === 'eris') {
    erisDeduction = Math.round(rdInput.qualifyingExpenditure * ERIS_ADDITIONAL_DEDUCTION_RATE * 100) / 100;
    taxAdjustedTradingProfit -= erisDeduction;
  }

  const tradingProfitForCT = Math.max(0, taxAdjustedTradingProfit);
  const currentYearTradingLoss =
    taxAdjustedTradingProfit < 0 ? Math.abs(taxAdjustedTradingProfit) : 0;

  const totalProfitsBeforeReliefs = tradingProfitForCT + filing.tax.nonTradingLoanIncome;

  let currentYearLossRelief = 0;
  if (currentYearTradingLoss > 0 && filing.tax.losses.claimCurrentYearRelief) {
    currentYearLossRelief = Math.min(currentYearTradingLoss, totalProfitsBeforeReliefs);
  }

  const afterCurrentYearLoss = totalProfitsBeforeReliefs - currentYearLossRelief;

  const lossesBroughtForward = filing.tax.losses.broughtForward;
  const lossesUsed = Math.min(lossesBroughtForward, afterCurrentYearLoss);
  const lossesCarriedForward = lossesBroughtForward - lossesUsed;

  const afterLosses = afterCurrentYearLoss - lossesUsed;
  const donationsUsed = Math.min(filing.tax.qualifyingDonations, afterLosses);
  const profitsChargeableToCT = afterLosses - donationsUsed;

  const tradingLossCarriedForward = currentYearTradingLoss - currentYearLossRelief;

  const splits = splitByFinancialYear(filing.period.startDate, filing.period.endDate);
  const totalDays = splits.reduce((sum, s) => sum + s.days, 0);

  let totalTax = 0;
  let totalMarginalRelief = 0;
  const financialYears: FinancialYearSplit[] = splits.map((split) => {
    const proportion = split.days / totalDays;
    const profit = Math.round(profitsChargeableToCT * proportion * 100) / 100;
    const rate = getCTRate(split.year);
    const { tax, marginalRelief } = computeTaxForYear(
      profit,
      rate,
      filing.tax.associatedCompanies,
      split.days,
      totalDays,
    );
    totalTax += tax;
    totalMarginalRelief += marginalRelief;

    const divisor = filing.tax.associatedCompanies + 1;
    const lowerLimit = (rate.smallProfitsLimit / divisor) * proportion;
    const upperLimit = (rate.marginalReliefUpperLimit / divisor) * proportion;
    const effectiveRate = profit > 0
      ? profit <= lowerLimit
        ? rate.smallProfitsRate
        : profit >= upperLimit
          ? rate.mainRate
          : tax / profit
      : 0;

    return {
      year: split.year,
      days: split.days,
      profit,
      rate: Math.round(effectiveRate * 10000) / 10000,
      tax,
    };
  });

  const corporationTax = Math.round(totalTax * 100) / 100;

  // R&D: compute credit/deduction and apply set-off
  let rd: RDComputationResult | undefined;
  let netCorporationTax = corporationTax;

  if (rdInput) {
    rd = computeRD(rdInput, preRDTradingProfit, corporationTax);
    if (rd.scheme === 'merged' && rd.creditSetOffAgainstCT) {
      netCorporationTax = Math.round((corporationTax - rd.creditSetOffAgainstCT) * 100) / 100;
    }
  }

  return {
    profitLossPerAccounts,
    totalAddBacks,
    adjustedTradingProfit,
    capitalAllowances: ca,
    taxAdjustedTradingProfit,
    nonTradingLoanIncome: filing.tax.nonTradingLoanIncome,
    totalProfitsBeforeReliefs,
    currentYearLossRelief,
    lossesBroughtForward,
    lossesUsed,
    lossesCarriedForward,
    qualifyingDonations: donationsUsed,
    profitsChargeableToCT,
    financialYears,
    corporationTax,
    marginalRelief: totalMarginalRelief,
    netCorporationTax,
    tradingLossCarriedForward,
    rd,
  };
}

export function computeCT600Boxes(filing: CT600Filing, result: TaxComputationResult): CT600Boxes {
  const fy = result.financialYears;
  const tradingProfits = Math.max(0, result.taxAdjustedTradingProfit);
  const lossesBfSetAgainstTradingProfits = Math.min(result.lossesUsed, tradingProfits);
  const taxAlreadyPaid = filing.tax.taxAlreadyPaid ?? 0;

  const boxes: CT600Boxes = {
    box1: filing.company.name,
    box2: filing.company.number,
    box3: filing.tax.utr,
    box4: filing.tax.returnType === 'new' ? '0' : '1',
    box30: filing.period.startDate,
    box35: filing.period.endDate,
    box145: filing.profitAndLoss?.current.turnover ?? 0,
    box155: tradingProfits,
    box160: lossesBfSetAgainstTradingProfits,
    box165: Math.max(0, tradingProfits - lossesBfSetAgainstTradingProfits),
    box172: result.nonTradingLoanIncome,
    box235: result.totalProfitsBeforeReliefs,
    box285: result.currentYearLossRelief,
    box300: result.totalProfitsBeforeReliefs - result.currentYearLossRelief - result.lossesUsed,
    box305: result.qualifyingDonations,
    box315: result.profitsChargeableToCT,
    box330: fy[0]?.year ?? 0,
    box335: fy[0]?.profit ?? 0,
    box340: (fy[0]?.rate ?? 0) * 100,
    box345: fy[0]?.tax ?? 0,
    box430: result.corporationTax,
    box440: result.netCorporationTax,
    box475: result.netCorporationTax,
    box510: taxAlreadyPaid,
    box525: Math.max(0, result.netCorporationTax - taxAlreadyPaid),
    box780: result.tradingLossCarriedForward,
  };

  if (fy.length > 1) {
    boxes.box380 = fy[1].year;
    boxes.box385 = fy[1].profit;
    boxes.box390 = fy[1].rate * 100;
    boxes.box395 = fy[1].tax;
  }

  if (result.rd) {
    if (result.rd.scheme === 'merged') {
      boxes.box530 = result.rd.creditAmount;
      boxes.box535 = result.rd.creditSetOffAgainstCT;
      if (result.rd.payableCredit && result.rd.payableCredit > 0) {
        boxes.box540 = result.rd.payableCredit;
      }
    } else {
      boxes.box660 = result.rd.additionalDeduction;
      if (result.rd.payableCreditAmount && result.rd.payableCreditAmount > 0) {
        boxes.box665 = result.rd.payableCreditAmount;
      }
    }
  }

  return boxes;
}
