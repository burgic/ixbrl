import type { CT600Filing, TaxComputationResult } from './types.js';
import { IXBRL_STYLES } from '../generator/styles.js';
import { escapeXml, formatMoney as formatMoneyUtil, formatDateLong } from '../utils/xml.js';

const TAXONOMY_DATE = '2024-01-01';

const CT_NS = {
  xhtml: 'http://www.w3.org/1999/xhtml',
  ix: 'http://www.xbrl.org/2013/inlineXBRL',
  link: 'http://www.xbrl.org/2003/linkbase',
  xlink: 'http://www.w3.org/1999/xlink',
  xbrli: 'http://www.xbrl.org/2003/instance',
  xbrldi: 'http://xbrl.org/2006/xbrldi',
  ixt2: 'http://www.xbrl.org/inlineXBRL/transformation/2011-07-31',
  iso4217: 'http://www.xbrl.org/2003/iso4217',
  'ct-comp': `http://www.hmrc.gov.uk/schemas/ct/comp/${TAXONOMY_DATE}`,
  dpl: `http://xbrl.frc.org.uk/dpl/${TAXONOMY_DATE}`,
  'uk-core': `http://xbrl.frc.org.uk/fr/${TAXONOMY_DATE}/core`,
  'uk-bus': `http://xbrl.frc.org.uk/cd/${TAXONOMY_DATE}/business`,
  'uk-geo': `http://xbrl.frc.org.uk/cd/${TAXONOMY_DATE}/countries`,
};

const CT_SCHEMA_REF = `http://www.hmrc.gov.uk/schemas/ct/comp/${TAXONOMY_DATE}/ct-comp-${TAXONOMY_DATE.substring(0, 4)}.xsd`;
const DPL_SCHEMA_REF = `https://xbrl.frc.org.uk/dpl/${TAXONOMY_DATE}/dpl-${TAXONOMY_DATE}.xsd`;

function formatMoney(value: number): string {
  return formatMoneyUtil(value);
}

function moneyFact(tag: string, value: number, ctx: string): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? ' sign="-"' : '';
  return `<ix:nonFraction name="${tag}" contextRef="${ctx}" unitRef="GBP" format="ixt2:numdotdecimal" decimals="0" scale="0"${sign}>${abs}</ix:nonFraction>`;
}

function hiddenStringFact(tag: string, value: string, ctx: string): string {
  return `          <ix:nonNumeric name="${tag}" contextRef="${ctx}">${escapeXml(value)}</ix:nonNumeric>`;
}

function hiddenDateFact(tag: string, dateStr: string, ctx: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const display = `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  return `          <ix:nonNumeric name="${tag}" contextRef="${ctx}" format="ixt2:datedaymonthyearen">${display}</ix:nonNumeric>`;
}

function rateFact(tag: string, value: number, ctx: string): string {
  return `<ix:nonFraction name="${tag}" contextRef="${ctx}" unitRef="pure" decimals="2">${value}</ix:nonFraction>`;
}

function yearFact(tag: string, value: number, ctx: string): string {
  return `<ix:nonFraction name="${tag}" contextRef="${ctx}" unitRef="pure" decimals="0">${value}</ix:nonFraction>`;
}

function buildContexts(filing: CT600Filing): string {
  const scheme = 'http://www.companieshouse.gov.uk/';
  const id = filing.company.number;
  const start = filing.period.startDate;
  const end = filing.period.endDate;

  return `      <xbrli:context id="company-period">
        <xbrli:entity>
          <xbrli:identifier scheme="${scheme}">${id}</xbrli:identifier>
          <xbrli:segment>
            <xbrldi:explicitMember dimension="ct-comp:BusinessTypeDimension">ct-comp:Company</xbrldi:explicitMember>
          </xbrli:segment>
        </xbrli:entity>
        <xbrli:period>
          <xbrli:startDate>${start}</xbrli:startDate>
          <xbrli:endDate>${end}</xbrli:endDate>
        </xbrli:period>
      </xbrli:context>
      <xbrli:context id="company-instant">
        <xbrli:entity>
          <xbrli:identifier scheme="${scheme}">${id}</xbrli:identifier>
          <xbrli:segment>
            <xbrldi:explicitMember dimension="ct-comp:BusinessTypeDimension">ct-comp:Company</xbrldi:explicitMember>
          </xbrli:segment>
        </xbrli:entity>
        <xbrli:period>
          <xbrli:instant>${end}</xbrli:instant>
        </xbrli:period>
      </xbrli:context>
      <xbrli:context id="trade-period">
        <xbrli:entity>
          <xbrli:identifier scheme="${scheme}">${id}</xbrli:identifier>
          <xbrli:segment>
            <xbrldi:typedMember dimension="ct-comp:BusinessNameDimension">
              <ct-comp:BusinessNameDomain>${escapeXml(filing.company.name)}</ct-comp:BusinessNameDomain>
            </xbrldi:typedMember>
            <xbrldi:explicitMember dimension="ct-comp:BusinessTypeDimension">ct-comp:Trade</xbrldi:explicitMember>
            <xbrldi:explicitMember dimension="ct-comp:LossReformDimension">ct-comp:Post-lossReform</xbrldi:explicitMember>
            <xbrldi:explicitMember dimension="ct-comp:TerritoryDimension">ct-comp:UK</xbrldi:explicitMember>
          </xbrli:segment>
        </xbrli:entity>
        <xbrli:period>
          <xbrli:startDate>${start}</xbrli:startDate>
          <xbrli:endDate>${end}</xbrli:endDate>
        </xbrli:period>
      </xbrli:context>
      <xbrli:context id="trade-instant">
        <xbrli:entity>
          <xbrli:identifier scheme="${scheme}">${id}</xbrli:identifier>
          <xbrli:segment>
            <xbrldi:typedMember dimension="ct-comp:BusinessNameDimension">
              <ct-comp:BusinessNameDomain>${escapeXml(filing.company.name)}</ct-comp:BusinessNameDomain>
            </xbrldi:typedMember>
            <xbrldi:explicitMember dimension="ct-comp:BusinessTypeDimension">ct-comp:Trade</xbrldi:explicitMember>
            <xbrldi:explicitMember dimension="ct-comp:LossReformDimension">ct-comp:Post-lossReform</xbrldi:explicitMember>
            <xbrldi:explicitMember dimension="ct-comp:TerritoryDimension">ct-comp:UK</xbrldi:explicitMember>
          </xbrli:segment>
        </xbrli:entity>
        <xbrli:period>
          <xbrli:instant>${end}</xbrli:instant>
        </xbrli:period>
      </xbrli:context>`;
}

export function generateComputationIxbrl(
  filing: CT600Filing,
  result: TaxComputationResult,
): string {
  const nsAttrs = Object.entries(CT_NS)
    .map(([prefix, uri]) => prefix === 'xhtml' ? `xmlns="${uri}"` : `xmlns:${prefix}="${uri}"`)
    .join('\n      ');

  const contexts = buildContexts(filing);
  const periodEnd = formatDateLong(filing.period.endDate);
  const periodStart = formatDateLong(filing.period.startDate);

  const hiddenFacts = [
    hiddenStringFact('ct-comp:CompanyName', filing.company.name, 'company-instant'),
    hiddenStringFact('ct-comp:TaxReference', filing.tax.utr, 'company-instant'),
    hiddenDateFact('ct-comp:PeriodOfAccountStartDate', filing.period.startDate, 'company-instant'),
    hiddenDateFact('ct-comp:PeriodOfAccountEndDate', filing.period.endDate, 'company-instant'),
    hiddenDateFact('ct-comp:StartOfPeriodCoveredByReturn', filing.period.startDate, 'company-instant'),
    hiddenDateFact('ct-comp:EndOfPeriodCoveredByReturn', filing.period.endDate, 'company-instant'),
    hiddenStringFact('ct-comp:NameOfProductionSoftware', filing.softwareName ?? 'ixbrl-filing-tool', 'company-instant'),
    hiddenStringFact('ct-comp:VersionOfProductionSoftware', filing.softwareVersion ?? '1.0.0', 'company-instant'),
  ].join('\n');

  const addBacks = filing.tax.addBacks;
  const ca = result.capitalAllowances;
  const fy = result.financialYears;

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html ${nsAttrs}>
  <head>
    <title>Tax Computation - ${escapeXml(filing.company.name)}</title>
    <style type="text/css">${IXBRL_STYLES}
    </style>
  </head>
  <body>
    <div class="hidden">
      <ix:header>
        <ix:hidden>
${hiddenFacts}
        </ix:hidden>
        <ix:references>
          <link:schemaRef xlink:type="simple" xlink:href="${CT_SCHEMA_REF}"/>
          <link:schemaRef xlink:type="simple" xlink:href="${DPL_SCHEMA_REF}"/>
        </ix:references>
        <ix:resources>
${contexts}
          <xbrli:unit id="GBP">
            <xbrli:measure>iso4217:GBP</xbrli:measure>
          </xbrli:unit>
          <xbrli:unit id="pure">
            <xbrli:measure>xbrli:pure</xbrli:measure>
          </xbrli:unit>
        </ix:resources>
      </ix:header>
    </div>

    <div id="report" class="report">
      <div class="page" id="computation">
        <div class="page-header">
          <div class="company-name">${escapeXml(filing.company.name)}</div>
          <div class="page-title">Corporation Tax Computation</div>
          <div class="page-subtitle">For the period ${periodStart} to ${periodEnd}</div>
        </div>

        <div class="section-header">Adjusted Trading Profit</div>
        <table class="sheet">
          <thead>
            <tr>
              <th class="label"></th>
              <th class="value">&#163;</th>
              <th class="value">&#163;</th>
            </tr>
          </thead>
          <tbody>
            <tr class="row">
              <td class="label">Profit/(loss) per accounts</td>
              <td class="value"></td>
              <td class="value">${moneyFact('ct-comp:ProfitLossPerAccounts', result.profitLossPerAccounts, 'trade-period')}</td>
            </tr>
            <tr class="spacer"><td></td><td></td><td></td></tr>
            <tr class="row heading"><td class="label" colspan="3">Add back disallowable expenditure:</td></tr>
${addBacks.depreciation ? `            <tr class="row indent">
              <td class="label">Depreciation</td>
              <td class="value">${moneyFact('ct-comp:AdjustmentsDepreciation', addBacks.depreciation, 'trade-period')}</td>
              <td class="value"></td>
            </tr>` : ''}
${addBacks.entertaining ? `            <tr class="row indent">
              <td class="label">Entertaining</td>
              <td class="value">${moneyFact('ct-comp:AdjustmentsEntertaining', addBacks.entertaining, 'trade-period')}</td>
              <td class="value"></td>
            </tr>` : ''}
${addBacks.charitableDonations ? `            <tr class="row indent">
              <td class="label">Charitable donations</td>
              <td class="value">${moneyFact('ct-comp:AdjustmentsDonations', addBacks.charitableDonations, 'trade-period')}</td>
              <td class="value"></td>
            </tr>` : ''}
${addBacks.finesAndPenalties ? `            <tr class="row indent">
              <td class="label">Fines and penalties</td>
              <td class="value">${moneyFact('ct-comp:AdjustmentsPenaltiesAndFines', addBacks.finesAndPenalties, 'trade-period')}</td>
              <td class="value"></td>
            </tr>` : ''}
${addBacks.otherDisallowable ? `            <tr class="row indent">
              <td class="label">Other disallowable expenditure</td>
              <td class="value">${moneyFact('ct-comp:AdjustmentsOtherAdditions', addBacks.otherDisallowable, 'trade-period')}</td>
              <td class="value"></td>
            </tr>` : ''}
            <tr class="spacer"><td></td><td></td><td></td></tr>
            <tr class="row subtotal">
              <td class="label">Adjusted trading profit/(loss)</td>
              <td class="value"></td>
              <td class="value">${moneyFact('ct-comp:AdjustedProfitOrLossBeforeAccountingPeriodAdjustments', result.adjustedTradingProfit, 'trade-period')}</td>
            </tr>
          </tbody>
        </table>

${ca.totalAllowances > 0 ? `        <div class="section-header">Capital Allowances</div>
        <table class="sheet">
          <tbody>
${ca.mainPoolBroughtForward > 0 ? `            <tr class="row">
              <td class="label">Main pool brought forward</td>
              <td class="value"></td>
              <td class="value">${formatMoney(ca.mainPoolBroughtForward)}</td>
            </tr>` : ''}
${ca.additions > 0 ? `            <tr class="row">
              <td class="label">Additions in period</td>
              <td class="value"></td>
              <td class="value">${formatMoney(ca.additions)}</td>
            </tr>` : ''}
${ca.aiaAmount > 0 ? `            <tr class="row">
              <td class="label">Annual Investment Allowance</td>
              <td class="value">${moneyFact('ct-comp:MainPoolAnnualInvestmentAllowance', ca.aiaAmount, 'trade-period')}</td>
              <td class="value"></td>
            </tr>` : ''}
${ca.wdaAmount > 0 ? `            <tr class="row">
              <td class="label">Writing down allowance @ ${(ca.wdaRate * 100).toFixed(0)}%</td>
              <td class="value">${moneyFact('ct-comp:MainPoolWritingDownAllowances', ca.wdaAmount, 'trade-period')}</td>
              <td class="value"></td>
            </tr>` : ''}
            <tr class="row subtotal">
              <td class="label">Total capital allowances</td>
              <td class="value"></td>
              <td class="value">${moneyFact('ct-comp:TotalCapitalAllowances', ca.totalAllowances, 'trade-period')}</td>
            </tr>
            <tr class="spacer"><td></td><td></td><td></td></tr>
            <tr class="row">
              <td class="label">Pool carried forward</td>
              <td class="value"></td>
              <td class="value">${formatMoney(ca.poolCarriedForward)}</td>
            </tr>
          </tbody>
        </table>` : ''}

        <div class="section-header">Tax Calculation</div>
        <table class="sheet">
          <tbody>
            <tr class="row">
              <td class="label">Tax-adjusted trading profit/(loss)</td>
              <td class="value"></td>
              <td class="value">${moneyFact('ct-comp:AdjustedTradingProfitOfThisPeriod', Math.max(0, result.taxAdjustedTradingProfit), 'trade-period')}</td>
            </tr>
${result.nonTradingLoanIncome > 0 ? `            <tr class="row">
              <td class="label">Non-trading loan relationship income</td>
              <td class="value"></td>
              <td class="value">${moneyFact('ct-comp:ProfitsAndGainsFromNon-tradingLoanRelationships', result.nonTradingLoanIncome, 'company-period')}</td>
            </tr>` : ''}
            <tr class="spacer"><td></td><td></td><td></td></tr>
            <tr class="row subtotal">
              <td class="label">Total profits before reliefs</td>
              <td class="value"></td>
              <td class="value">${moneyFact('ct-comp:ProfitsBeforeOtherDeductionsAndReliefs', result.totalProfitsBeforeReliefs, 'company-period')}</td>
            </tr>
${result.currentYearLossRelief > 0 ? `            <tr class="row">
              <td class="label">Less: current year trading loss set against total profits (s37 CTA 2010)</td>
              <td class="value"></td>
              <td class="value">(${moneyFact('ct-comp:TradingLossesSetAgainstTotalProfits', result.currentYearLossRelief, 'company-period')})</td>
            </tr>` : ''}
${result.lossesUsed > 0 ? `            <tr class="row">
              <td class="label">Less: trading losses brought forward</td>
              <td class="value"></td>
              <td class="value">(${moneyFact('ct-comp:TradingLossesBroughtForward', result.lossesUsed, 'trade-period')})</td>
            </tr>` : ''}
${result.qualifyingDonations > 0 ? `            <tr class="row">
              <td class="label">Less: qualifying charitable donations</td>
              <td class="value"></td>
              <td class="value">(${moneyFact('ct-comp:QualifyingDonations', result.qualifyingDonations, 'company-period')})</td>
            </tr>` : ''}
            <tr class="spacer"><td></td><td></td><td></td></tr>
            <tr class="row total">
              <td class="label">Profits chargeable to Corporation Tax</td>
              <td class="value"></td>
              <td class="value">${moneyFact('ct-comp:TotalProfitsChargeableToCorporationTax', result.profitsChargeableToCT, 'company-period')}</td>
            </tr>
            <tr class="spacer"><td></td><td></td><td></td></tr>
${fy.map((f, i) => `            <tr class="row">
              <td class="label">FY${f.year} (${f.days} days): &#163;${formatMoney(f.profit)} @ ${yearFact(i === 0 ? 'ct-comp:FinancialYear1CoveredByTheReturn' : 'ct-comp:FinancialYear2CoveredByTheReturn', f.year, 'company-period')} ${rateFact(i === 0 ? 'ct-comp:FY1FirstRateOfTax' : 'ct-comp:FY2FirstRateOfTax', f.rate * 100, 'company-period')}%</td>
              <td class="value"></td>
              <td class="value">${moneyFact(i === 0 ? 'ct-comp:FY1TaxAtFirstRate' : 'ct-comp:FY2TaxAtFirstRate', f.tax, 'company-period')}</td>
            </tr>`).join('\n')}
${result.marginalRelief > 0 ? `            <tr class="row">
              <td class="label">Less: marginal relief</td>
              <td class="value"></td>
              <td class="value">(${formatMoney(result.marginalRelief)})</td>
            </tr>` : ''}
            <tr class="spacer"><td></td><td></td><td></td></tr>
            <tr class="row total">
              <td class="label">Corporation Tax chargeable</td>
              <td class="value"></td>
              <td class="value">${moneyFact('ct-comp:CorporationTaxChargeable', result.corporationTax, 'company-period')}</td>
            </tr>
            <tr class="spacer"><td></td><td></td><td></td></tr>
            <tr class="row total">
              <td class="label">Corporation Tax payable</td>
              <td class="value"></td>
              <td class="value">${moneyFact('ct-comp:TaxPayable', result.netCorporationTax, 'company-period')}</td>
            </tr>
          </tbody>
        </table>

${result.rd ? `        <div class="section-header">R&amp;D Tax Relief</div>
        <table class="sheet">
          <tbody>${result.rd.scheme === 'merged' ? `
            <tr class="row">
              <td class="label">Qualifying R&amp;D expenditure</td>
              <td class="value"></td>
              <td class="value">${formatMoney(result.rd.qualifyingExpenditure)}</td>
            </tr>
            <tr class="row">
              <td class="label">R&amp;D expenditure credit @ ${((result.rd.creditRate ?? 0) * 100).toFixed(0)}%</td>
              <td class="value"></td>
              <td class="value">${moneyFact('ct-comp:RDExpenditureCredit', result.rd.creditAmount ?? 0, 'company-period')}</td>
            </tr>
            <tr class="row">
              <td class="label">Credit set off against Corporation Tax</td>
              <td class="value"></td>
              <td class="value">(${moneyFact('ct-comp:RDExpenditureCreditSetAgainstCT', result.rd.creditSetOffAgainstCT ?? 0, 'company-period')})</td>
            </tr>${(result.rd.payableCredit ?? 0) > 0 ? `
            <tr class="row">
              <td class="label">Payable R&amp;D credit${result.rd.payeNicCap !== undefined ? ' (capped at PAYE/NIC)' : ''}</td>
              <td class="value"></td>
              <td class="value">${moneyFact('ct-comp:RDPayableCredit', result.rd.payableCredit ?? 0, 'company-period')}</td>
            </tr>` : ''}` : `
            <tr class="row">
              <td class="label">Qualifying R&amp;D expenditure</td>
              <td class="value"></td>
              <td class="value">${formatMoney(result.rd.qualifyingExpenditure)}</td>
            </tr>
            <tr class="row">
              <td class="label">R&amp;D intensity ratio</td>
              <td class="value"></td>
              <td class="value">${((result.rd.rdIntensityRatio ?? 0) * 100).toFixed(1)}%</td>
            </tr>
            <tr class="row">
              <td class="label">ERIS additional deduction @ ${((result.rd.additionalDeductionRate ?? 0) * 100).toFixed(0)}%</td>
              <td class="value"></td>
              <td class="value">${moneyFact('ct-comp:RDEnhancedExpenditure', result.rd.additionalDeduction ?? 0, 'trade-period')}</td>
            </tr>${(result.rd.payableCreditAmount ?? 0) > 0 ? `
            <tr class="row">
              <td class="label">Surrenderable trading loss</td>
              <td class="value"></td>
              <td class="value">${formatMoney(result.rd.surrenderableAmount ?? 0)}</td>
            </tr>
            <tr class="row">
              <td class="label">ERIS payable tax credit @ ${((result.rd.payableCreditRate ?? 0) * 100).toFixed(1)}%</td>
              <td class="value"></td>
              <td class="value">${moneyFact('ct-comp:RDPayableTaxCredit', result.rd.payableCreditAmount ?? 0, 'company-period')}</td>
            </tr>` : ''}`}
          </tbody>
        </table>
` : ''}
${result.tradingLossCarriedForward > 0 ? `        <div class="section-header">Losses</div>
        <table class="sheet">
          <tbody>
            <tr class="row">
              <td class="label">Trading loss carried forward</td>
              <td class="value"></td>
              <td class="value">${moneyFact('ct-comp:TradingLossesCarriedForwardTotal', result.tradingLossCarriedForward, 'trade-instant')}</td>
            </tr>
          </tbody>
        </table>` : ''}
      </div>
    </div>
  </body>
</html>`;
}
