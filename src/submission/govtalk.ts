import { createHash } from 'crypto';
import type { SubmissionConfig, CompanyType } from '../types/filing.js';

const GATEWAY_URL = 'https://xmlgw.companieshouse.gov.uk/v1-0/xmlgw/Gateway';

const GOVTALK_NS = 'http://www.govtalk.gov.uk/CM/envelope';
const GOVTALK_SCHEMA = 'http://xmlgw.companieshouse.gov.uk/v2-1/schema/Egov_ch-v2-0.xsd';
const FORM_NS = 'http://xmlgw.companieshouse.gov.uk/Header';
const FORM_SCHEMA = 'http://xmlgw.companieshouse.gov.uk/v1-1/schema/forms/FormSubmission-v2-11.xsd';
const STATUS_NS = 'http://xmlgw.companieshouse.gov.uk';
const STATUS_SCHEMA = 'http://xmlgw.companieshouse.gov.uk/v2-1/schema/forms/GetSubmissionStatus-v2-5.xsd';

function md5(input: string): string {
  return createHash('md5').update(input, 'utf-8').digest('hex');
}

function buildEnvelope(
  config: SubmissionConfig,
  messageClass: string,
  transactionId: number,
  body: string,
): string {
  const senderId = md5(config.presenterId);
  const authValue = md5(config.authenticationValue);
  const testFlag = config.testMode ? '1' : '0';

  return `<?xml version="1.0" encoding="UTF-8"?>
<GovTalkMessage xmlns="${GOVTALK_NS}"
                xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
                xsi:schemaLocation="${GOVTALK_NS} ${GOVTALK_SCHEMA}">
  <EnvelopeVersion>1.0</EnvelopeVersion>
  <Header>
    <MessageDetails>
      <Class>${messageClass}</Class>
      <Qualifier>request</Qualifier>
      <TransactionID>${transactionId}</TransactionID>
      <GatewayTest>${testFlag}</GatewayTest>
    </MessageDetails>
    <SenderDetails>
      <IDAuthentication>
        <SenderID>${senderId}</SenderID>
        <Authentication>
          <Method>clear</Method>
          <Value>${authValue}</Value>
        </Authentication>
      </IDAuthentication>
      <EmailAddress>${config.email}</EmailAddress>
    </SenderDetails>
  </Header>
  <GovTalkDetails>
    <Keys/>
  </GovTalkDetails>
  <Body>
${body}
  </Body>
</GovTalkMessage>`;
}

export interface AccountsSubmissionParams {
  companyNumber: string;
  companyName: string;
  companyType: CompanyType;
  dateSigned: string;
  documentDate: string;
  ixbrlContent: string;
  submissionNumber: string;
}

export function buildAccountsSubmission(
  config: SubmissionConfig,
  params: AccountsSubmissionParams,
  transactionId: number,
): string {
  const base64Data = Buffer.from(params.ixbrlContent, 'utf-8').toString('base64');
  const filename = `accounts-${params.companyNumber}.html`;

  const formBody = `    <FormSubmission xmlns="${FORM_NS}"
                    xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
                    xsi:schemaLocation="${FORM_NS} ${FORM_SCHEMA}">
      <FormHeader>
        <CompanyNumber>${params.companyNumber}</CompanyNumber>
        <CompanyType>${params.companyType}</CompanyType>
        <CompanyName>${params.companyName}</CompanyName>
        <CompanyAuthenticationCode>${config.companyAuthCode}</CompanyAuthenticationCode>
        <PackageReference>${config.packageReference}</PackageReference>
        <Language>EN</Language>
        <FormIdentifier>Accounts</FormIdentifier>
        <SubmissionNumber>${params.submissionNumber}</SubmissionNumber>
        <ContactName>${config.contactName}</ContactName>
        <ContactNumber>${config.contactNumber}</ContactNumber>
      </FormHeader>
      <DateSigned>${params.dateSigned}</DateSigned>
      <Form/>
      <Document>
        <Data>${base64Data}</Data>
        <Date>${params.documentDate}</Date>
        <Filename>${filename}</Filename>
        <ContentType>application/xml</ContentType>
        <Category>ACCOUNTS</Category>
      </Document>
    </FormSubmission>`;

  return buildEnvelope(config, 'Accounts', transactionId, formBody);
}

export function buildStatusRequest(
  config: SubmissionConfig,
  submissionNumber: string,
  transactionId: number,
): string {
  const statusBody = `    <GetSubmissionStatus xmlns="${STATUS_NS}"
                       xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
                       xsi:schemaLocation="${STATUS_NS} ${STATUS_SCHEMA}">
      <SubmissionNumber>${submissionNumber}</SubmissionNumber>
      <PresenterID>${config.presenterId}</PresenterID>
    </GetSubmissionStatus>`;

  return buildEnvelope(config, 'GetSubmissionStatus', transactionId, statusBody);
}

export interface GatewayResponse {
  qualifier: string;
  transactionId: string;
  errors?: GatewayError[];
  submissionStatus?: string;
  submissionNumber?: string;
  pollInterval?: number;
  rawXml: string;
}

export interface GatewayError {
  raisedBy: string;
  number: string;
  type: string;
  text: string;
  location?: string;
}

function extractTag(xml: string, tag: string): string | undefined {
  const regex = new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`, 'i');
  const match = xml.match(regex);
  return match?.[1];
}

function extractTagContent(xml: string, tag: string): string | undefined {
  const regex = new RegExp(`<${tag}[^>]*>(.*?)</${tag}>`, 'is');
  const match = xml.match(regex);
  return match?.[1];
}

export function parseGatewayResponse(xml: string): GatewayResponse {
  const qualifier = extractTag(xml, 'Qualifier') || 'unknown';
  const transactionId = extractTag(xml, 'TransactionID') || '';

  const response: GatewayResponse = {
    qualifier,
    transactionId,
    rawXml: xml,
  };

  const pollIntervalStr = extractTag(xml, 'PollInterval');
  if (pollIntervalStr) {
    response.pollInterval = parseInt(pollIntervalStr, 10);
  }

  const errorsBlock = extractTagContent(xml, 'GovTalkErrors');
  if (errorsBlock) {
    const errorRegex = /<Error>(.*?)<\/Error>/gs;
    const errors: GatewayError[] = [];
    let match;
    while ((match = errorRegex.exec(errorsBlock)) !== null) {
      const errorXml = match[1];
      errors.push({
        raisedBy: extractTag(errorXml, 'RaisedBy') || '',
        number: extractTag(errorXml, 'Number') || '',
        type: extractTag(errorXml, 'Type') || '',
        text: extractTag(errorXml, 'Text') || '',
        location: extractTag(errorXml, 'Location'),
      });
    }
    if (errors.length > 0) {
      response.errors = errors;
    }
  }

  response.submissionNumber = extractTag(xml, 'SubmissionNumber');
  response.submissionStatus =
    extractTag(xml, 'SubmissionStatus') || extractTag(xml, 'Status');

  return response;
}

export async function submitToGateway(xmlPayload: string): Promise<GatewayResponse> {
  const res = await fetch(GATEWAY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/xml' },
    body: xmlPayload,
  });

  const responseXml = await res.text();
  return parseGatewayResponse(responseXml);
}

export async function submitAndPoll(
  config: SubmissionConfig,
  params: AccountsSubmissionParams,
  startTransactionId: number,
  maxPolls: number = 30,
  pollIntervalMs: number = 10000,
): Promise<GatewayResponse> {
  const submissionXml = buildAccountsSubmission(config, params, startTransactionId);
  const submitResponse = await submitToGateway(submissionXml);

  if (submitResponse.qualifier === 'error') {
    return submitResponse;
  }

  const interval = submitResponse.pollInterval
    ? submitResponse.pollInterval * 1000
    : pollIntervalMs;

  let txId = startTransactionId + 1;

  for (let i = 0; i < maxPolls; i++) {
    await new Promise((resolve) => setTimeout(resolve, interval));

    const statusXml = buildStatusRequest(config, params.submissionNumber, txId++);
    const statusResponse = await submitToGateway(statusXml);

    if (statusResponse.qualifier === 'error') {
      return statusResponse;
    }

    const status = statusResponse.submissionStatus?.toLowerCase();
    if (status === 'accepted' || status === 'rejected') {
      return statusResponse;
    }
  }

  return {
    qualifier: 'timeout',
    transactionId: String(txId),
    submissionStatus: 'timeout',
    rawXml: '',
  };
}
