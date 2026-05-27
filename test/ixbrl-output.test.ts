import { describe, it, expect } from 'vitest';
import { generateIxbrl } from '../src/generator/ixbrl.js';
import { generateComputationIxbrl } from '../src/ct600/computation-ixbrl.js';
import { computeTax } from '../src/ct600/tax-computation.js';
import { buildCT600Xml } from '../src/ct600/ct600-xml.js';
import { computeCT600Boxes } from '../src/ct600/tax-computation.js';
import { sampleFiling } from './sample-data.js';
import type { CT600Filing } from '../src/ct600/types.js';

const ct600Filing: CT600Filing = {
  ...sampleFiling,
  profitAndLoss: {
    current: { turnover: 18000, grossProfit: 18000, administrativeExpenses: 20751, profitBeforeTax: -2434, profitAfterTax: -2434 },
    prior: { turnover: 25000, grossProfit: 25000, administrativeExpenses: 19000, profitBeforeTax: 6000, tax: 1140, profitAfterTax: 4860 },
  },
  tax: {
    utr: '0000000000',
    returnType: 'new',
    addBacks: { depreciation: 637, entertaining: 0, charitableDonations: 20, finesAndPenalties: 0, otherDisallowable: 0 },
    capitalAllowances: { mainPoolBroughtForward: 0, additions: 0, aiaClaimAmount: 0, wdaRate: 0.18, disposals: 0 },
    losses: { broughtForward: 0, claimCurrentYearRelief: true },
    nonTradingLoanIncome: 317,
    qualifyingDonations: 0,
    associatedCompanies: 0,
    declarant: { name: 'Christian Burgin', status: 'Director' },
    contact: { firstName: 'Christian', surname: 'Burgin' },
    vendorId: '0000',
  },
};

describe('accounts iXBRL output', () => {
  const ixbrl = generateIxbrl(sampleFiling);

  it('is valid XHTML', () => {
    expect(ixbrl).toContain('<?xml version="1.0"');
    expect(ixbrl).toContain('<html');
    expect(ixbrl).toContain('</html>');
  });

  it('contains ix:header with schema ref', () => {
    expect(ixbrl).toContain('<ix:header>');
    expect(ixbrl).toContain('link:schemaRef');
    expect(ixbrl).toContain('FRS-102');
  });

  it('has required contexts', () => {
    expect(ixbrl).toContain('id="current-period"');
    expect(ixbrl).toContain('id="previous-period"');
    expect(ixbrl).toContain('id="current-period-end"');
    expect(ixbrl).toContain('id="previous-period-end"');
    expect(ixbrl).toContain('id="report-date"');
  });

  it('has equity class contexts for share capital', () => {
    expect(ixbrl).toContain('id="equity-shares-current"');
    expect(ixbrl).toContain('id="equity-shares-prior"');
    expect(ixbrl).toContain('EquityClassesDimension');
  });

  it('uses equity-shares context for share capital facts', () => {
    const shareCapitalFacts = ixbrl.match(/contextRef="equity-shares-(current|prior)"/g);
    expect(shareCapitalFacts).not.toBeNull();
    expect(shareCapitalFacts!.length).toBeGreaterThanOrEqual(2);
  });

  it('tags company name', () => {
    expect(ixbrl).toContain('uk-bus:EntityCurrentLegalOrRegisteredName');
    expect(ixbrl).toContain('FOUR TWO STRATEGY LTD');
  });

  it('tags balance sheet figures', () => {
    expect(ixbrl).toContain('uk-core:CurrentAssets');
    expect(ixbrl).toContain('uk-core:NetAssetsLiabilities');
    expect(ixbrl).toContain('uk-core:Equity');
  });

  it('contains statutory statements', () => {
    expect(ixbrl).toContain('micro-entity provisions');
    expect(ixbrl).toContain('section 477');
  });
});

describe('computation iXBRL output', () => {
  const result = computeTax(ct600Filing);
  const compIxbrl = generateComputationIxbrl(ct600Filing, result);

  it('is valid XHTML', () => {
    expect(compIxbrl).toContain('<?xml version="1.0"');
    expect(compIxbrl).toContain('</html>');
  });

  it('contains HMRC CT computation taxonomy ref', () => {
    expect(compIxbrl).toContain('hmrc.gov.uk/schemas/ct/comp');
  });

  it('does not duplicate TradingLossesOfThisOrLaterAP in the same context', () => {
    const matches = compIxbrl.match(/ct-comp:TradingLossesOfThisOrLaterAP/g);
    expect(matches).toBeNull();
  });

  it('uses distinct concepts for s37 relief and loss carried forward', () => {
    if (result.currentYearLossRelief > 0) {
      expect(compIxbrl).toContain('ct-comp:TradingLossesSetAgainstTotalProfits');
    }
    if (result.tradingLossCarriedForward > 0) {
      expect(compIxbrl).toContain('ct-comp:TradingLossesCarriedForwardTotal');
    }
  });
});

describe('CT600 XML output', () => {
  const result = computeTax(ct600Filing);
  const boxes = computeCT600Boxes(ct600Filing, result);
  const compIxbrl = generateComputationIxbrl(ct600Filing, result);
  const acctIxbrl = generateIxbrl(ct600Filing);
  const ct600Xml = buildCT600Xml(ct600Filing, boxes, result, compIxbrl, acctIxbrl, true);

  it('is valid GovTalk envelope', () => {
    expect(ct600Xml).toContain('<GovTalkMessage');
    expect(ct600Xml).toContain('</GovTalkMessage>');
    expect(ct600Xml).toContain('<EnvelopeVersion>2.0</EnvelopeVersion>');
  });

  it('contains IRmark', () => {
    expect(ct600Xml).toContain('<IRmark Type="generic">');
    expect(ct600Xml).not.toContain('PLACEHOLDER');
  });

  it('uses test message class in test mode', () => {
    expect(ct600Xml).toContain('HMRC-CT-CT600-TIL');
    expect(ct600Xml).toContain('<GatewayTest>1</GatewayTest>');
  });

  it('contains company tax return', () => {
    expect(ct600Xml).toContain('<CompanyTaxReturn');
    expect(ct600Xml).toContain('<CompanyName>FOUR TWO STRATEGY LTD</CompanyName>');
  });

  it('contains base64-encoded attachments', () => {
    expect(ct600Xml).toContain('<EncodedInlineXBRLDocument>');
    expect(ct600Xml).toContain('<Computation>');
    expect(ct600Xml).toContain('<Accounts>');
  });

  it('contains losses carried forward', () => {
    expect(ct600Xml).toContain('<TradingLossesCarriedForward>');
  });
});
