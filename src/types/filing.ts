export interface CompanyDetails {
  name: string;
  number: string;
  entityScheme: string;
  formation: {
    country: CompanyCountry;
    date: string;
    form: LegalForm;
  };
  jurisdiction: string;
  vatRegistration?: string;
  activities: string;
  sicCodes: string[];
  isDormant: boolean;
  address: CompanyAddress;
  contact?: ContactDetails;
  website?: { url: string; description: string };
}

export type CompanyCountry = 'england-and-wales' | 'scotland' | 'northern-ireland';
export type CompanyType = 'EW' | 'SC' | 'NI' | 'R' | 'OC' | 'SO' | 'NC';

export type LegalForm =
  | 'private-limited-company'
  | 'public-limited-company'
  | 'limited-liability-partnership';

export interface CompanyAddress {
  line1: string;
  line2?: string;
  line3?: string;
  city: string;
  county?: string;
  postcode: string;
  country: string;
}

export interface ContactDetails {
  name: string;
  email?: string;
  phone?: {
    countryCode: string;
    areaCode: string;
    number: string;
    type: 'landline' | 'mobile' | 'fax';
  };
}

export interface ReportingPeriod {
  name: string;
  startDate: string;
  endDate: string;
}

export interface Director {
  name: string;
}

export interface BalanceSheetFigures {
  current: BalanceSheetLine;
  prior: BalanceSheetLine;
}

export interface BalanceSheetLine {
  fixedAssets?: number;
  tangibleAssets?: number;

  currentAssets?: number;
  debtors?: number;
  cashAtBank?: number;
  prepaymentsAndAccruedIncome?: number;

  creditorsWithinOneYear?: number;
  tradeCreditors?: number;
  otherCreditors?: number;
  corporationTaxOwed?: number;

  netCurrentAssets?: number;
  totalAssetsLessCurrentLiabilities?: number;

  creditorsAfterOneYear?: number;
  provisionsForLiabilities?: number;
  accrualsAndDeferredIncome?: number;

  netAssets?: number;

  shareCapital?: number;
  profitAndLossAccount?: number;
  equity?: number;
}

export interface PnLFigures {
  current: PnLLine;
  prior: PnLLine;
}

export interface PnLLine {
  turnover?: number;
  costOfSales?: number;
  grossProfit?: number;
  administrativeExpenses?: number;
  otherOperatingIncome?: number;
  operatingProfit?: number;
  interestReceivable?: number;
  interestPayable?: number;
  profitBeforeTax?: number;
  tax?: number;
  profitAfterTax?: number;
}

export interface DirectorAdvancesNote {
  current: number;
  prior: number;
}

export interface Filing {
  company: CompanyDetails;
  period: ReportingPeriod;
  priorPeriod: ReportingPeriod;
  directors: Director[];
  signing: {
    date: string;
    signatoryDirectorIndex: number;
  };
  balanceSheet: BalanceSheetFigures;
  profitAndLoss?: PnLFigures;
  notes: {
    employeesAverage: { current: number; prior: number };
    directorAdvances?: DirectorAdvancesNote;
    dividends?: { current: number; prior: number };
  };
  publishPnL: boolean;
  isRevised?: boolean;
  softwareName?: string;
  softwareVersion?: string;
}

export interface SubmissionConfig {
  presenterId: string;
  authenticationValue: string;
  companyAuthCode: string;
  email: string;
  contactName: string;
  contactNumber: string;
  packageReference: string;
  testMode: boolean;
}
