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
  rdClaim?: RDClaimInput;

  nonTradingLoanIncome: number;
  qualifyingDonations: number;

  associatedCompanies: number;
  taxAlreadyPaid?: number;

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

export interface RDClaimInput {
  scheme: 'merged' | 'eris';
  qualifyingExpenditure: number;
  staffCosts?: number;
  subcontractorCosts?: number;
  consumables?: number;
  software?: number;
  otherQualifying?: number;
  // ERIS: total company expenditure to verify ≥30% R&D intensity
  totalExpenditure?: number;
  // PAYE/NIC liability for capping payable credit (merged scheme)
  payeNicLiability?: number;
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

  rd?: RDComputationResult;
}

export interface RDComputationResult {
  scheme: 'merged' | 'eris';
  qualifyingExpenditure: number;

  // Merged scheme
  creditRate?: number;
  creditAmount?: number;
  creditSetOffAgainstCT?: number;
  excessCredit?: number;
  payeNicCap?: number;
  payableCredit?: number;
  creditSurrendered?: number;

  // ERIS
  additionalDeductionRate?: number;
  additionalDeduction?: number;
  enhancedLoss?: number;
  surrenderableAmount?: number;
  payableCreditRate?: number;
  payableCreditAmount?: number;

  rdIntensityRatio?: number;
  netBenefit: number;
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

  // R&D boxes
  box530?: number; // R&D expenditure credit (merged scheme credit amount)
  box535?: number; // R&D expenditure credit set against CT
  box540?: number; // R&D payable credit
  box660?: number; // ERIS enhanced expenditure (additional deduction)
  box665?: number; // ERIS payable tax credit
}
