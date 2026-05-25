export interface PriorCT600Data {
  companyName?: string;
  companyNumber?: string;
  utr?: string;
  periodStart?: string;
  periodEnd?: string;

  turnover?: number;
  tradingProfits?: number;
  tradingLossesBroughtForward?: number;
  netTradingProfits?: number;
  nonTradingLoanIncome?: number;
  profitsBeforeDeductions?: number;
  chargeableProfits?: number;
  corporationTax?: number;
  taxPayable?: number;

  tradingLossesCarriedForward?: number;

  caPoolCarriedForward?: number;
}

function extractTag(xml: string, tag: string): string | undefined {
  const regex = new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`, 'i');
  return xml.match(regex)?.[1]?.trim();
}

function extractMoney(xml: string, tag: string): number | undefined {
  const val = extractTag(xml, tag);
  if (val === undefined) return undefined;
  const num = parseFloat(val);
  return isNaN(num) ? undefined : num;
}

function extractTagContent(xml: string, tag: string): string | undefined {
  const regex = new RegExp(`<${tag}[^>]*>(.*?)</${tag}>`, 'is');
  return xml.match(regex)?.[1];
}

export function parseCT600Xml(xml: string): PriorCT600Data {
  const result: PriorCT600Data = {};

  const companyInfo = extractTagContent(xml, 'CompanyInformation');
  if (companyInfo) {
    result.companyName = extractTag(companyInfo, 'CompanyName');
    result.companyNumber = extractTag(companyInfo, 'RegistrationNumber');
    result.utr = extractTag(companyInfo, 'Reference');

    const period = extractTagContent(companyInfo, 'PeriodCovered');
    if (period) {
      result.periodStart = extractTag(period, 'From');
      result.periodEnd = extractTag(period, 'To');
    }
  }

  const turnover = extractTagContent(xml, 'Turnover');
  if (turnover) {
    result.turnover = extractMoney(turnover, 'Total');
  }

  const taxCalc = extractTagContent(xml, 'CompanyTaxCalculation');
  if (taxCalc) {
    const trading = extractTagContent(taxCalc, 'Trading');
    if (trading) {
      result.tradingProfits = extractMoney(trading, 'Profits');
      result.tradingLossesBroughtForward = extractMoney(trading, 'LossesBroughtForward');
      result.netTradingProfits = extractMoney(trading, 'NetProfits');
    }

    result.nonTradingLoanIncome = extractMoney(taxCalc, 'IncomeStatedNet');
    result.profitsBeforeDeductions = extractMoney(taxCalc, 'ProfitsBeforeOtherDeductions');
    result.chargeableProfits = extractMoney(taxCalc, 'ChargeableProfits');
    result.corporationTax = extractMoney(taxCalc, 'CorporationTax');
    result.taxPayable = extractMoney(taxCalc, 'NetCorporationTaxChargeable');
  }

  const losses = extractTagContent(xml, 'Losses');
  if (losses) {
    result.tradingLossesCarriedForward = extractMoney(losses, 'TradingLossesCarriedForward');
  }

  return result;
}

export interface CarryForwardValues {
  lossesBroughtForward: number;
  caPoolBroughtForward: number;
  priorPeriodEnd: string | undefined;
}

export function extractCarryForward(prior: PriorCT600Data): CarryForwardValues {
  return {
    lossesBroughtForward: prior.tradingLossesCarriedForward ?? 0,
    caPoolBroughtForward: prior.caPoolCarriedForward ?? 0,
    priorPeriodEnd: prior.periodEnd,
  };
}

export function parseCT600FromIxbrl(ixbrlHtml: string): Partial<PriorCT600Data> {
  const result: Partial<PriorCT600Data> = {};

  const factRegex = /<ix:nonFraction[^>]*name="([^"]*)"[^>]*>([^<]*)<\/ix:nonFraction>/g;
  let match;
  while ((match = factRegex.exec(ixbrlHtml)) !== null) {
    const name = match[1];
    const value = parseFloat(match[2].replace(/,/g, ''));
    if (isNaN(value)) continue;

    switch (name) {
      case 'ct-comp:TradingLossesOfThisOrLaterAP':
        result.tradingLossesCarriedForward = value;
        break;
      case 'ct-comp:TotalProfitsChargeableToCorporationTax':
        result.chargeableProfits = value;
        break;
      case 'ct-comp:CorporationTaxChargeable':
        result.corporationTax = value;
        break;
      case 'ct-comp:TaxPayable':
        result.taxPayable = value;
        break;
    }
  }

  const stringFactRegex = /<ix:nonNumeric[^>]*name="([^"]*)"[^>]*>([^<]*)<\/ix:nonNumeric>/g;
  while ((match = stringFactRegex.exec(ixbrlHtml)) !== null) {
    const name = match[1];
    const value = match[2].trim();

    switch (name) {
      case 'ct-comp:CompanyName':
        result.companyName = value;
        break;
      case 'ct-comp:TaxReference':
        result.utr = value;
        break;
    }
  }

  return result;
}
