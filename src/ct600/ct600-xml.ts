import { createHash } from 'crypto';
import type { CT600Filing, CT600Boxes, TaxComputationResult } from './types.js';

const CT_NS = 'http://www.govtalk.gov.uk/taxation/CT/5';
const ENVELOPE_NS = 'http://www.govtalk.gov.uk/CM/envelope';
const SCHEMA_VERSION = '2024-v1.0';

import { escapeXml } from '../utils/xml.js';

function money(value: number): string {
  return value.toFixed(2);
}

function buildCompanyTaxReturn(
  filing: CT600Filing,
  boxes: CT600Boxes,
  result: TaxComputationResult,
  computationIxbrl: string,
  accountsIxbrl?: string,
): string {
  const fy = result.financialYears;
  const hasSecondFY = fy.length > 1;

  let supplementaryPages = '';

  let attachments = '';
  if (computationIxbrl || accountsIxbrl) {
    const compB64 = computationIxbrl
      ? Buffer.from(computationIxbrl.replace(/^\uFEFF/, ''), 'utf-8').toString('base64')
      : '';
    const acctB64 = accountsIxbrl
      ? Buffer.from(accountsIxbrl.replace(/^\uFEFF/, ''), 'utf-8').toString('base64')
      : '';

    attachments = `
        <AttachedFiles>
          <XBRLsubmission>${computationIxbrl ? `
            <Computation>
              <Instance>
                <EncodedInlineXBRLDocument>${compB64}</EncodedInlineXBRLDocument>
              </Instance>
            </Computation>` : ''}${accountsIxbrl ? `
            <Accounts>
              <Instance>
                <EncodedInlineXBRLDocument>${acctB64}</EncodedInlineXBRLDocument>
              </Instance>
            </Accounts>` : ''}
          </XBRLsubmission>
        </AttachedFiles>`;
  }

  return `      <CompanyTaxReturn ReturnType="${filing.tax.returnType}">
        <CompanyInformation>
          <CompanyName>${escapeXml(boxes.box1)}</CompanyName>
          <RegistrationNumber>${escapeXml(boxes.box2)}</RegistrationNumber>
          <Reference>${escapeXml(boxes.box3)}</Reference>
          <CompanyType>${escapeXml(boxes.box4)}</CompanyType>
          <PeriodCovered>
            <From>${boxes.box30}</From>
            <To>${boxes.box35}</To>
          </PeriodCovered>
        </CompanyInformation>
        <ReturnInfoSummary>
          <ThisPeriod>yes</ThisPeriod>
          <Computations>
            <ThisPeriodComputations>yes</ThisPeriodComputations>
          </Computations>
          <Accounts>
            <ThisPeriodAccounts>yes</ThisPeriodAccounts>
          </Accounts>
        </ReturnInfoSummary>
        <Turnover>
          <Total>${money(boxes.box145)}</Total>
        </Turnover>
        <CompanyTaxCalculation>
          <Income>
            <Trading>
              <Profits>${money(boxes.box155)}</Profits>
              <LossesBroughtForward>${money(boxes.box160)}</LossesBroughtForward>
              <NetProfits>${money(boxes.box165)}</NetProfits>
            </Trading>${boxes.box172 > 0 ? `
            <IncomeStatedNet>${money(boxes.box172)}</IncomeStatedNet>` : ''}
          </Income>
          <ProfitsBeforeOtherDeductions>${money(boxes.box235)}</ProfitsBeforeOtherDeductions>${boxes.box285 > 0 ? `
          <TradingLossesSetAgainstProfits>${money(boxes.box285)}</TradingLossesSetAgainstProfits>` : ''}
          <ChargesAndReliefs>
            <ProfitsBeforeDonationsAndGroupRelief>${money(boxes.box300)}</ProfitsBeforeDonationsAndGroupRelief>${boxes.box305 > 0 ? `
            <QualifyingDonations>${money(boxes.box305)}</QualifyingDonations>` : ''}
          </ChargesAndReliefs>
          <ChargeableProfits>${money(boxes.box315)}</ChargeableProfits>
          <CorporationTaxChargeable>
            <FinancialYearOne>
              <Year>${boxes.box330}</Year>
              <Details>
                <Profit>${money(boxes.box335)}</Profit>
                <TaxRate>${boxes.box340.toFixed(2)}</TaxRate>
                <Tax>${money(boxes.box345)}</Tax>
              </Details>
            </FinancialYearOne>${hasSecondFY ? `
            <FinancialYearTwo>
              <Year>${boxes.box380}</Year>
              <Details>
                <Profit>${money(boxes.box385!)}</Profit>
                <TaxRate>${boxes.box390!.toFixed(2)}</TaxRate>
                <Tax>${money(boxes.box395!)}</Tax>
              </Details>
            </FinancialYearTwo>` : ''}
          </CorporationTaxChargeable>
          <CorporationTax>${money(boxes.box430)}</CorporationTax>${result.marginalRelief > 0 ? `
          <MarginalRelief>${money(result.marginalRelief)}</MarginalRelief>` : ''}
          <NetCorporationTaxChargeable>${money(boxes.box440)}</NetCorporationTaxChargeable>
        </CompanyTaxCalculation>${boxes.box530 !== undefined || boxes.box660 !== undefined ? `
        <RDRelief>${boxes.box530 !== undefined ? `
          <RDExpenditureCredit>${money(boxes.box530)}</RDExpenditureCredit>` : ''}${boxes.box535 !== undefined ? `
          <RDCreditSetAgainstCT>${money(boxes.box535)}</RDCreditSetAgainstCT>` : ''}${boxes.box540 !== undefined ? `
          <RDPayableCredit>${money(boxes.box540)}</RDPayableCredit>` : ''}${boxes.box660 !== undefined ? `
          <RDEnhancedExpenditure>${money(boxes.box660)}</RDEnhancedExpenditure>` : ''}${boxes.box665 !== undefined ? `
          <RDPayableTaxCredit>${money(boxes.box665)}</RDPayableTaxCredit>` : ''}
        </RDRelief>` : ''}
        <CalculationOfTaxOutstandingOrOverpaid>
          <NetCorporationTaxLiability>${money(boxes.box475)}</NetCorporationTaxLiability>${boxes.box510 > 0 ? `
          <TaxAlreadyPaid>${money(boxes.box510)}</TaxAlreadyPaid>` : ''}
          <TaxPayable>${money(boxes.box525)}</TaxPayable>
        </CalculationOfTaxOutstandingOrOverpaid>${result.tradingLossCarriedForward > 0 ? `
        <Losses>
          <TradingLossesCarriedForward>${money(result.tradingLossCarriedForward)}</TradingLossesCarriedForward>
        </Losses>` : ''}
        <Declaration>
          <AcceptDeclaration>yes</AcceptDeclaration>
          <Name>${escapeXml(filing.tax.declarant.name)}</Name>
          <Status>${escapeXml(filing.tax.declarant.status)}</Status>
        </Declaration>${attachments}
      </CompanyTaxReturn>`;
}

function buildIRenvelope(
  filing: CT600Filing,
  boxes: CT600Boxes,
  result: TaxComputationResult,
  computationIxbrl: string,
  accountsIxbrl?: string,
): string {
  const companyTaxReturn = buildCompanyTaxReturn(filing, boxes, result, computationIxbrl, accountsIxbrl);
  const contact = filing.tax.contact;

  const irEnvelopeContent = `    <IRenvelope xmlns="${CT_NS}">
      <IRheader>
        <Keys>
          <Key Type="UTR">${escapeXml(filing.tax.utr)}</Key>
        </Keys>
        <PeriodEnd>${filing.period.endDate}</PeriodEnd>
        <Principal>
          <Contact>
            <Name>
              ${contact.title ? `<Ttl>${escapeXml(contact.title)}</Ttl>` : ''}
              <Fore>${escapeXml(contact.firstName)}</Fore>
              <Sur>${escapeXml(contact.surname)}</Sur>
            </Name>${contact.email ? `
            <Email>${escapeXml(contact.email)}</Email>` : ''}${contact.phone ? `
            <Telephone>
              <Number>${escapeXml(contact.phone)}</Number>
            </Telephone>` : ''}
          </Contact>
        </Principal>
        <DefaultCurrency>GBP</DefaultCurrency>
        <Manifest>
          <Contains>
            <Reference>
              <Namespace>${CT_NS}</Namespace>
              <SchemaVersion>${SCHEMA_VERSION}</SchemaVersion>
              <TopElementName>CompanyTaxReturn</TopElementName>
            </Reference>
          </Contains>
        </Manifest>
        <IRmark Type="generic">PLACEHOLDER</IRmark>
        <Sender>Company</Sender>
      </IRheader>
${companyTaxReturn}
    </IRenvelope>`;

  return irEnvelopeContent;
}

export function computeIRmark(bodyXml: string): string {
  const withoutIRmark = bodyXml.replace(
    /<IRmark[^>]*>.*?<\/IRmark>/s,
    '',
  );

  const bodyElement = `<Body xmlns="${ENVELOPE_NS}" xmlns:ct="${CT_NS}">${withoutIRmark}</Body>`;

  const hash = createHash('sha1').update(bodyElement, 'utf-8').digest();
  return hash.toString('base64');
}

export function buildCT600Xml(
  filing: CT600Filing,
  boxes: CT600Boxes,
  result: TaxComputationResult,
  computationIxbrl: string,
  accountsIxbrl?: string,
  testMode: boolean = true,
): string {
  let irEnvelope = buildIRenvelope(filing, boxes, result, computationIxbrl, accountsIxbrl);

  const irmark = computeIRmark(irEnvelope);
  irEnvelope = irEnvelope.replace(
    '<IRmark Type="generic">PLACEHOLDER</IRmark>',
    `<IRmark Type="generic">${irmark}</IRmark>`,
  );

  const creds = filing.hmrcCredentials;
  const senderId = creds?.gatewayUserId ?? '';
  const password = creds?.gatewayPassword ?? '';
  const vendorId = filing.tax.vendorId;
  const messageClass = testMode ? 'HMRC-CT-CT600-TIL' : 'HMRC-CT-CT600';
  const gatewayTest = testMode ? '1' : '0';
  const timestamp = new Date().toISOString();

  return `<?xml version="1.0" encoding="UTF-8"?>
<GovTalkMessage xmlns="${ENVELOPE_NS}"
                xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <EnvelopeVersion>2.0</EnvelopeVersion>
  <Header>
    <MessageDetails>
      <Class>${messageClass}</Class>
      <Qualifier>request</Qualifier>
      <Function>submit</Function>
      <CorrelationID/>
      <Transformation>XML</Transformation>
      <GatewayTest>${gatewayTest}</GatewayTest>
    </MessageDetails>
    <SenderDetails>
      <IDAuthentication>
        <SenderID>${escapeXml(senderId)}</SenderID>
        <Authentication>
          <Method>clear</Method>
          <Role>principal</Role>
          <Value>${escapeXml(password)}</Value>
        </Authentication>
      </IDAuthentication>
    </SenderDetails>
  </Header>
  <GovTalkDetails>
    <Keys>
      <Key Type="UTR">${escapeXml(filing.tax.utr)}</Key>
    </Keys>
    <TargetDetails>
      <Organisation>HMRC</Organisation>
    </TargetDetails>
    <ChannelRouting>
      <Channel>
        <URI>${escapeXml(vendorId)}</URI>
        <Product>${escapeXml(filing.softwareName ?? 'ixbrl-filing-tool')}</Product>
        <Version>${escapeXml(filing.softwareVersion ?? '1.0.0')}</Version>
      </Channel>
      <Timestamp>${timestamp}</Timestamp>
    </ChannelRouting>
  </GovTalkDetails>
  <Body>
${irEnvelope}
  </Body>
</GovTalkMessage>`;
}
