import type { Filing } from '../types/filing.js';

export interface CT600Filing extends Filing {
  tax: TaxData;
  hmrcCredentials?: HMRCCredentials;
}

export interface TaxData {
  utr: string;
  returnType: 'new' | 'amended';

  addBacks: TaxAddBacks;
  capitalAllowances: CapitalAllowancesInput;
  losses: LossesInput;

  nonTradingLoanIncome: number;
  qualifyingDonations: number;

  associatedCompanies: number;

  declarant: {
    name: string;
    status: string;
  };

  contact: {
    title?: string;
    firstName: string;
    surname: string;
    email?: string;
    phone?: string;
  };

  vendorId: string;
}

export interface TaxAddBacks {
  depreciation: number;
  entertaining: number;
  charitableDonations: number;
  finesAndPenalties: number;
  otherDisallowable: number;
}

export interface CapitalAllowancesInput {
  mainPoolBroughtForward: number;
  additions: number;
  aiaClaimAmount: number;
  wdaRate: number;
  disposals: number;
}

export interface LossesInput {
  broughtForward: number;
  claimCurrentYearRelief: boolean;
}

export interface HMRCCredentials {
  gatewayUserId: string;
  gatewayPassword: string;
}

export interface TaxComputationResult {
  profitLossPerAccounts: number;

  totalAddBacks: number;
  adjustedTradingProfit: number;

  capitalAllowances: CapitalAllowancesComputed;
  taxAdjustedTradingProfit: number;

  nonTradingLoanIncome: number;
  totalProfitsBeforeReliefs: number;

  currentYearLossRelief: number;
  lossesBroughtForward: number;
  lossesUsed: number;
  lossesCarriedForward: number;

  qualifyingDonations: number;
  profitsChargeableToCT: number;

  financialYears: FinancialYearSplit[];
  corporationTax: number;
  marginalRelief: number;
  netCorporationTax: number;

  tradingLossCarriedForward: number;
}

export interface CapitalAllowancesComputed {
  mainPoolBroughtForward: number;
  additions: number;
  disposals: number;
  aiaAmount: number;
  balanceForWDA: number;
  wdaRate: number;
  wdaAmount: number;
  totalAllowances: number;
  poolCarriedForward: number;
}

export interface FinancialYearSplit {
  year: number;
  days: number;
  profit: number;
  rate: number;
  tax: number;
}

export interface CT600Boxes {
  box1: string;
  box2: string;
  box3: string;
  box4: string;
  box30: string;
  box35: string;
  box145: number;
  box155: number;
  box160: number;
  box165: number;
  box172: number;
  box235: number;
  box285: number;
  box300: number;
  box305: number;
  box315: number;
  box330: number;
  box335: number;
  box340: number;
  box345: number;
  box380?: number;
  box385?: number;
  box390?: number;
  box395?: number;
  box430: number;
  box440: number;
  box475: number;
  box510: number;
  box525: number;
  box780: number;
}
