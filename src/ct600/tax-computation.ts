import type {
  CT600Filing,
  TaxComputationResult,
  CapitalAllowancesComputed,
  FinancialYearSplit,
  CT600Boxes,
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

function splitByFinancialYear(startDate: string, endDate: string): Array<{ year: number; days: number }> {
  const start = new Date(startDate + 'T00:00:00');
  const end = new Date(endDate + 'T00:00:00');

  const fyStart = financialYearForDate(start);
  const fyEnd = financialYearForDate(end);

  if (fyStart === fyEnd) {
    const totalDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    return [{ year: fyStart, days: totalDays }];
  }

  const boundary = new Date(`${fyStart + 1}-04-01T00:00:00`);
  const daysInFirst = Math.round((boundary.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  const daysInSecond = Math.round((end.getTime() - boundary.getTime()) / (1000 * 60 * 60 * 24));

  return [
    { year: fyStart, days: daysInFirst },
    { year: fyEnd, days: daysInSecond },
  ];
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
): { tax: number; marginalRelief: number } {
  if (profit <= 0) return { tax: 0, marginalRelief: 0 };

  const divisor = associatedCompanies + 1;
  const lowerLimit = rate.smallProfitsLimit / divisor;
  const upperLimit = rate.marginalReliefUpperLimit / divisor;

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
  const taxAdjustedTradingProfit = adjustedTradingProfit - ca.totalAllowances;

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
    );
    totalTax += tax;
    totalMarginalRelief += marginalRelief;

    const effectiveRate = profit > 0
      ? profit <= rate.smallProfitsLimit / (filing.tax.associatedCompanies + 1)
        ? rate.smallProfitsRate
        : profit >= rate.marginalReliefUpperLimit / (filing.tax.associatedCompanies + 1)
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
  const netCorporationTax = corporationTax;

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
  };
}

export function computeCT600Boxes(filing: CT600Filing, result: TaxComputationResult): CT600Boxes {
  const fy = result.financialYears;

  const boxes: CT600Boxes = {
    box1: filing.company.name,
    box2: filing.company.number,
    box3: filing.tax.utr,
    box4: filing.tax.returnType === 'new' ? '0' : '1',
    box30: filing.period.startDate,
    box35: filing.period.endDate,
    box145: filing.profitAndLoss?.current.turnover ?? 0,
    box155: Math.max(0, result.taxAdjustedTradingProfit),
    box160: result.lossesUsed,
    box165: Math.max(0, result.taxAdjustedTradingProfit) - result.lossesUsed,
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
    box510: result.netCorporationTax,
    box525: result.netCorporationTax,
    box780: result.tradingLossCarriedForward,
  };

  if (fy.length > 1) {
    boxes.box380 = fy[1].year;
    boxes.box385 = fy[1].profit;
    boxes.box390 = fy[1].rate * 100;
    boxes.box395 = fy[1].tax;
  }

  return boxes;
}
