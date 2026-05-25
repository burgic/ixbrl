import type { Filing, BalanceSheetLine } from '../types/filing.js';
import { NS, SCHEMA_REF, TAXONOMY_DATE } from '../taxonomy/namespaces.js';
import { BALANCE_SHEET_CONCEPTS, DOCUMENT_CONCEPTS, STATEMENT_CONCEPTS, CONTACT_CONCEPTS } from '../taxonomy/concepts.js';
import { buildContexts, renderContext } from './contexts.js';
import {
  renderMoneyFactWithDisplay,
  renderStringFact,
  renderDateFact,
  renderBoolFact,
  renderCountFact,
  renderHiddenStringFact,
  renderHiddenDateFact,
  renderHiddenBoolFact,
  renderHiddenCountFact,
  formatMoney,
} from './facts.js';
import { IXBRL_STYLES } from './styles.js';

function formatDateLong(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00');
  const day = date.getDate();
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  return `${day} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function renderBalanceSheetRow(
  label: string,
  field: keyof BalanceSheetLine,
  filing: Filing,
  options: {
    indent?: boolean;
    isTotal?: boolean;
    isSubtotal?: boolean;
    contextCurrent?: string;
    contextPrior?: string;
  } = {},
): string {
  const concept = BALANCE_SHEET_CONCEPTS[field];
  if (!concept) return '';

  const currentValue = filing.balanceSheet.current[field];
  const priorValue = filing.balanceSheet.prior[field];

  if (currentValue === undefined && priorValue === undefined) return '';

  const ctxCurrent = options.contextCurrent || 'current-period-end';
  const ctxPrior = options.contextPrior || 'previous-period-end';

  const cssClass = [
    'row',
    options.indent ? 'indent' : '',
    options.isTotal ? 'total' : '',
    options.isSubtotal ? 'subtotal' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const currentCell =
    currentValue !== undefined
      ? renderMoneyFactWithDisplay(concept, currentValue, ctxCurrent)
      : '-';

  const priorCell =
    priorValue !== undefined
      ? renderMoneyFactWithDisplay(concept, priorValue, ctxPrior)
      : '-';

  return `        <tr class="${cssClass}">
          <td class="label">${label}</td>
          <td class="value">${currentCell}</td>
          <td class="value">${priorCell}</td>
        </tr>`;
}

function renderCreditorsRow(
  label: string,
  field: 'creditorsWithinOneYear' | 'creditorsAfterOneYear',
  filing: Filing,
  options: { indent?: boolean; isSubtotal?: boolean } = {},
): string {
  const concept = BALANCE_SHEET_CONCEPTS[field];
  if (!concept) return '';

  const currentValue = filing.balanceSheet.current[field];
  const priorValue = filing.balanceSheet.prior[field];

  if (currentValue === undefined && priorValue === undefined) return '';

  const ctxSuffix = field === 'creditorsWithinOneYear' ? 'within-one-year' : 'after-one-year';
  const ctxCurrent = `creditors-${ctxSuffix}`;
  const ctxPrior = `creditors-${ctxSuffix}-prior`;

  const cssClass = [
    'row',
    options.indent ? 'indent' : '',
    options.isSubtotal ? 'subtotal' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const currentCell =
    currentValue !== undefined
      ? renderMoneyFactWithDisplay(concept, currentValue, ctxCurrent)
      : '-';

  const priorCell =
    priorValue !== undefined
      ? renderMoneyFactWithDisplay(concept, priorValue, ctxPrior)
      : '-';

  return `        <tr class="${cssClass}">
          <td class="label">${label}</td>
          <td class="value">${currentCell}</td>
          <td class="value">${priorCell}</td>
        </tr>`;
}

export function generateIxbrl(filing: Filing): string {
  const contexts = buildContexts(filing);
  const contextXml = contexts.map(renderContext).join('\n');
  const title = 'Unaudited Micro-Entity Accounts';
  const periodEndFormatted = formatDateLong(filing.period.endDate);
  const signingDirector = filing.directors[filing.signing.signatoryDirectorIndex];

  const hiddenFacts = buildHiddenFacts(filing, title);

  const balanceSheetRows = buildBalanceSheetRows(filing);

  const statementSection = buildStatements(filing);
  const signatureSection = buildSignature(filing, signingDirector.name);
  const companyInfoPage = buildCompanyInfoPage(filing);
  const notesPage = buildNotesPage(filing);

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="${NS.xhtml}"
      xmlns:ix="${NS.ix}"
      xmlns:link="${NS.link}"
      xmlns:xlink="${NS.xlink}"
      xmlns:xbrli="${NS.xbrli}"
      xmlns:xbrldi="${NS.xbrldi}"
      xmlns:ixt2="${NS.ixt2}"
      xmlns:iso4217="${NS.iso4217}"
      xmlns:uk-core="${NS['uk-core']}"
      xmlns:uk-bus="${NS['uk-bus']}"
      xmlns:uk-geo="${NS['uk-geo']}"
      xmlns:uk-direp="${NS['uk-direp']}"
      xmlns:uk-aurep="${NS['uk-aurep']}"
      xmlns:uk-accrep="${NS['uk-accrep']}">
  <head>
    <title>${title}</title>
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
          <link:schemaRef xlink:type="simple" xlink:href="${SCHEMA_REF}"/>
        </ix:references>
        <ix:resources>
${contextXml}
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
      <!-- Title Page -->
      <div class="page" id="title-page">
        <div class="titlepage">
          <div class="company-number">Company registration no. ${filing.company.number} (${filing.company.jurisdiction})</div>
          <div class="company-name">${renderStringFact(DOCUMENT_CONCEPTS.companyName, filing.company.name, 'current-period')}</div>
          <div class="title">${title}</div>
          <div class="subtitle">For the year ended ${renderDateFact(DOCUMENT_CONCEPTS.balanceSheetDate, filing.period.endDate, 'current-period-end')}</div>
        </div>
      </div>

${companyInfoPage}

      <!-- Statement of Financial Position -->
      <div class="page" id="balance-sheet">
        <div class="page-header">
          <div class="company-name">${filing.company.name}</div>
          <div class="page-title">Statement of Financial Position</div>
          <div class="page-subtitle">As at ${periodEndFormatted}</div>
        </div>
        <table class="sheet">
          <thead>
            <tr>
              <th class="label"></th>
              <th class="value">${filing.period.name}<br/>&#163;</th>
              <th class="value">${filing.priorPeriod.name}<br/>&#163;</th>
            </tr>
          </thead>
          <tbody>
${balanceSheetRows}
          </tbody>
        </table>
${statementSection}
${signatureSection}
      </div>

${notesPage}
    </div>
  </body>
</html>`;
}

function buildHiddenFacts(filing: Filing, title: string): string {
  const facts: string[] = [];

  facts.push(renderHiddenStringFact(DOCUMENT_CONCEPTS.reportTitle, title, 'current-period'));
  facts.push(renderHiddenDateFact(DOCUMENT_CONCEPTS.reportDate, filing.signing.date, 'report-date'));
  facts.push(renderHiddenDateFact(DOCUMENT_CONCEPTS.authorisedDate, filing.signing.date, 'current-period-end'));
  facts.push(renderHiddenDateFact(DOCUMENT_CONCEPTS.periodStart, filing.period.startDate, 'report-date'));
  facts.push(renderHiddenDateFact(DOCUMENT_CONCEPTS.periodEnd, filing.period.endDate, 'report-date'));
  facts.push(renderHiddenStringFact(DOCUMENT_CONCEPTS.companyNumber, filing.company.number, 'current-period'));
  facts.push(renderHiddenBoolFact(DOCUMENT_CONCEPTS.isDormant, filing.company.isDormant, 'current-period'));
  facts.push(renderHiddenStringFact(DOCUMENT_CONCEPTS.activities, filing.company.activities, 'current-period'));

  facts.push(renderHiddenStringFact(DOCUMENT_CONCEPTS.accountingStandards, '', 'accounting-standards'));
  facts.push(renderHiddenStringFact(DOCUMENT_CONCEPTS.accountsType, '', 'accounts-type'));
  facts.push(renderHiddenStringFact(DOCUMENT_CONCEPTS.accountsStatus, '', 'accounts-status'));
  facts.push(renderHiddenStringFact(DOCUMENT_CONCEPTS.legalForm, '', 'entity-legal-form'));
  facts.push(renderHiddenStringFact(DOCUMENT_CONCEPTS.countryOfIncorporation, '', 'entity-country'));
  facts.push(renderHiddenDateFact(DOCUMENT_CONCEPTS.dateOfIncorporation, filing.company.formation.date, 'report-date'));

  if (filing.company.sicCodes.length > 0) {
    const sicTags = [DOCUMENT_CONCEPTS.sic1, DOCUMENT_CONCEPTS.sic2, DOCUMENT_CONCEPTS.sic3, DOCUMENT_CONCEPTS.sic4];
    filing.company.sicCodes.forEach((code, i) => {
      if (i < 4) {
        facts.push(renderHiddenStringFact(sicTags[i], code, 'current-period'));
      }
    });
  }

  if (filing.softwareName) {
    facts.push(renderHiddenStringFact(DOCUMENT_CONCEPTS.softwareName, filing.softwareName, 'current-period'));
  }
  if (filing.softwareVersion) {
    facts.push(renderHiddenStringFact(DOCUMENT_CONCEPTS.softwareVersion, filing.softwareVersion, 'current-period'));
  }

  facts.push(renderHiddenBoolFact(DOCUMENT_CONCEPTS.isRevised, filing.isRevised ?? false, 'current-period'));

  if (filing.company.address) {
    const addr = filing.company.address;
    facts.push(renderHiddenStringFact(CONTACT_CONCEPTS.addressLine1, addr.line1, 'contact-country'));
    if (addr.line2) facts.push(renderHiddenStringFact(CONTACT_CONCEPTS.addressLine2, addr.line2, 'contact-country'));
    if (addr.line3) facts.push(renderHiddenStringFact(CONTACT_CONCEPTS.addressLine3, addr.line3, 'contact-country'));
    facts.push(renderHiddenStringFact(CONTACT_CONCEPTS.city, addr.city, 'contact-country'));
    if (addr.county) facts.push(renderHiddenStringFact(CONTACT_CONCEPTS.county, addr.county, 'contact-country'));
    facts.push(renderHiddenStringFact(CONTACT_CONCEPTS.postcode, addr.postcode, 'contact-country'));
  }

  return facts.join('\n');
}

function buildBalanceSheetRows(filing: Filing): string {
  const rows: string[] = [];

  rows.push(renderBalanceSheetRow('Fixed assets', 'tangibleAssets', filing, { indent: true }));
  rows.push(renderBalanceSheetRow('', 'fixedAssets', filing, { isSubtotal: true }));
  rows.push('        <tr class="spacer"><td></td><td></td><td></td></tr>');

  rows.push(renderBalanceSheetRow('Current assets', 'currentAssets', filing, { isSubtotal: true }));
  rows.push('        <tr class="spacer"><td></td><td></td><td></td></tr>');

  rows.push(renderBalanceSheetRow('Prepayments and accrued income', 'prepaymentsAndAccruedIncome', filing));
  rows.push('        <tr class="spacer"><td></td><td></td><td></td></tr>');

  rows.push(renderCreditorsRow('Creditors: falling due within one year', 'creditorsWithinOneYear', filing));
  rows.push('        <tr class="spacer"><td></td><td></td><td></td></tr>');

  rows.push(renderBalanceSheetRow('Net current assets (liabilities)', 'netCurrentAssets', filing, { isSubtotal: true }));
  rows.push('        <tr class="spacer"><td></td><td></td><td></td></tr>');

  rows.push(renderBalanceSheetRow('Total assets less current liabilities', 'totalAssetsLessCurrentLiabilities', filing, { isSubtotal: true }));
  rows.push('        <tr class="spacer"><td></td><td></td><td></td></tr>');

  rows.push(renderCreditorsRow('Creditors: falling due after more than one year', 'creditorsAfterOneYear', filing));
  rows.push(renderBalanceSheetRow('Provisions for liabilities', 'provisionsForLiabilities', filing));
  rows.push(renderBalanceSheetRow('Accruals and deferred income', 'accrualsAndDeferredIncome', filing));
  rows.push('        <tr class="spacer"><td></td><td></td><td></td></tr>');

  rows.push(renderBalanceSheetRow('Net assets', 'netAssets', filing, { isTotal: true }));
  rows.push('        <tr class="spacer"><td></td><td></td><td></td></tr>');

  rows.push('        <tr class="row heading"><td class="label" colspan="3">Capital and reserves</td></tr>');
  rows.push(renderBalanceSheetRow('Called up share capital', 'shareCapital', filing, { indent: true }));
  rows.push(renderBalanceSheetRow('Profit and loss account', 'profitAndLossAccount', filing, { indent: true }));
  rows.push('        <tr class="spacer"><td></td><td></td><td></td></tr>');
  rows.push(renderBalanceSheetRow('Total equity', 'equity', filing, { isTotal: true }));

  return rows.filter(Boolean).join('\n');
}

function buildStatements(filing: Filing): string {
  const periodEndFormatted = formatDateLong(filing.period.endDate);

  return `        <div class="statutory-note">
          <p>${renderStringFact(STATEMENT_CONCEPTS.preparedSmallCompanyRegime, `These accounts have been prepared in accordance with the micro-entity provisions of the Companies Act 2006.`, 'current-period')}</p>
        </div>
        <div class="statutory-note">
          <p>${renderStringFact(STATEMENT_CONCEPTS.exemptFromAudit, `For the year ending ${periodEndFormatted} the company was entitled to exemption from audit under section 477 of the Companies Act 2006 relating to small companies.`, 'current-period')}</p>
        </div>
        <div class="statutory-note">
          <p>${renderStringFact(STATEMENT_CONCEPTS.membersNotRequiredAudit, `The members have not required the company to obtain an audit in accordance with section 476 of the Companies Act 2006.`, 'current-period')}</p>
        </div>
        <div class="statutory-note">
          <p>${renderStringFact(STATEMENT_CONCEPTS.directorsResponsibilities, `The director(s) acknowledge their responsibilities for complying with the requirements of the Companies Act 2006 with respect to accounting records and the preparation of accounts.`, 'current-period')}</p>
        </div>`;
}

function buildSignature(filing: Filing, signatoryName: string): string {
  const signingDate = formatDateLong(filing.signing.date);

  return `        <div class="signature-block">
          <p>Approved by the board and authorised for issue on ${renderDateFact(DOCUMENT_CONCEPTS.authorisedDate, filing.signing.date, 'current-period-end')}.</p>
          <p>Signed on behalf of the board, by ${renderStringFact(DOCUMENT_CONCEPTS.signingDirector, signatoryName, 'signing-officer')}.</p>
        </div>`;
}

function buildCompanyInfoPage(filing: Filing): string {
  const directorsHtml = filing.directors
    .map(
      (d, i) =>
        `            <tr><td class="label">${i === 0 ? 'Director(s)' : ''}</td><td>${renderStringFact(DOCUMENT_CONCEPTS.directorName, d.name, `director-${i + 1}`)}</td></tr>`,
    )
    .join('\n');

  const addr = filing.company.address;
  const addressLines = [addr.line1, addr.line2, addr.line3, addr.city, addr.county, addr.postcode]
    .filter(Boolean)
    .join('<br/>');

  return `      <!-- Company Information -->
      <div class="page" id="company-info">
        <div class="page-header">
          <div class="company-name">${filing.company.name}</div>
          <div class="page-title">Company Information</div>
        </div>
        <table class="info-table">
${directorsHtml}
            <tr><td class="label">Company number</td><td>${filing.company.number}</td></tr>
            <tr><td class="label">Registered office</td><td>${addressLines}</td></tr>
        </table>
      </div>`;
}

function buildNotesPage(filing: Filing): string {
  return `      <!-- Notes to the Accounts -->
      <div class="page" id="notes">
        <div class="page-header">
          <div class="company-name">${filing.company.name}</div>
          <div class="page-title">Notes to the Accounts</div>
        </div>
        <div class="section-header">1. General information</div>
        <p>${filing.company.name} is a private company limited by shares, incorporated in ${filing.company.jurisdiction}. The registered office is ${filing.company.address.line1}, ${filing.company.address.city}, ${filing.company.address.postcode}.</p>

        <div class="section-header">2. Employees</div>
        <table class="info-table">
          <tr>
            <td class="label">Average number of employees during the year</td>
            <td>${renderCountFact(DOCUMENT_CONCEPTS.averageEmployees, filing.notes.employeesAverage.current, 'current-period')}</td>
          </tr>
          <tr>
            <td class="label">Average number of employees during the prior year</td>
            <td>${renderCountFact(DOCUMENT_CONCEPTS.averageEmployees, filing.notes.employeesAverage.prior, 'previous-period')}</td>
          </tr>
        </table>
      </div>`;
}
