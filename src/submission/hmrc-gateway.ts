export interface HMRCSubmissionResponse {
  qualifier: string;
  correlationId: string;
  pollInterval?: number;
  pollEndpoint?: string;
  errors?: HMRCError[];
  successMessages?: string[];
  rawXml: string;
}

export interface HMRCError {
  raisedBy: string;
  number: string;
  type: string;
  text: string;
  location?: string;
}

const HMRC_ENDPOINTS = {
  test: 'https://test-transaction-engine.tax.service.gov.uk/submission',
  live: 'https://transaction-engine.tax.service.gov.uk/submission',
} as const;

const HMRC_POLL_ENDPOINTS = {
  test: 'https://test-transaction-engine.tax.service.gov.uk/poll',
  live: 'https://transaction-engine.tax.service.gov.uk/poll',
} as const;

function extractTag(xml: string, tag: string): string | undefined {
  const regex = new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`, 'i');
  return xml.match(regex)?.[1];
}

function extractTagContent(xml: string, tag: string): string | undefined {
  const regex = new RegExp(`<${tag}[^>]*>(.*?)</${tag}>`, 'is');
  return xml.match(regex)?.[1];
}

function extractAttribute(xml: string, tag: string, attr: string): string | undefined {
  const regex = new RegExp(`<${tag}[^>]*${attr}="([^"]*)"`, 'i');
  return xml.match(regex)?.[1];
}

function parseResponse(xml: string): HMRCSubmissionResponse {
  const qualifier = extractTag(xml, 'Qualifier') || 'unknown';
  const correlationId = extractTag(xml, 'CorrelationID') || '';

  const response: HMRCSubmissionResponse = {
    qualifier,
    correlationId,
    rawXml: xml,
  };

  const pollIntervalStr = extractAttribute(xml, 'ResponseEndPoint', 'PollInterval');
  if (pollIntervalStr) {
    response.pollInterval = parseInt(pollIntervalStr, 10);
  }

  const endpointContent = extractTagContent(xml, 'ResponseEndPoint');
  if (endpointContent) {
    const trimmed = endpointContent.trim();
    if (trimmed.startsWith('http')) {
      response.pollEndpoint = trimmed;
    }
  }

  const errorsBlock = extractTagContent(xml, 'GovTalkErrors');
  if (errorsBlock) {
    const errorRegex = /<Error>(.*?)<\/Error>/gs;
    const errors: HMRCError[] = [];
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

  const successBlock = extractTagContent(xml, 'SuccessResponse');
  if (successBlock) {
    const messageRegex = /<Message[^>]*>(.*?)<\/Message>/gs;
    const messages: string[] = [];
    let m;
    while ((m = messageRegex.exec(successBlock)) !== null) {
      messages.push(m[1].trim());
    }
    if (messages.length > 0) {
      response.successMessages = messages;
    }
  }

  return response;
}

function buildPollRequest(correlationId: string, messageClass: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<GovTalkMessage xmlns="http://www.govtalk.gov.uk/CM/envelope">
  <EnvelopeVersion>2.0</EnvelopeVersion>
  <Header>
    <MessageDetails>
      <Class>${messageClass}</Class>
      <Qualifier>poll</Qualifier>
      <Function>submit</Function>
      <CorrelationID>${correlationId}</CorrelationID>
      <Transformation>XML</Transformation>
    </MessageDetails>
  </Header>
  <GovTalkDetails>
    <Keys/>
  </GovTalkDetails>
  <Body/>
</GovTalkMessage>`;
}

function buildDeleteRequest(correlationId: string, messageClass: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<GovTalkMessage xmlns="http://www.govtalk.gov.uk/CM/envelope">
  <EnvelopeVersion>2.0</EnvelopeVersion>
  <Header>
    <MessageDetails>
      <Class>${messageClass}</Class>
      <Qualifier>request</Qualifier>
      <Function>delete</Function>
      <CorrelationID>${correlationId}</CorrelationID>
      <Transformation>XML</Transformation>
    </MessageDetails>
  </Header>
  <GovTalkDetails>
    <Keys/>
  </GovTalkDetails>
  <Body/>
</GovTalkMessage>`;
}

export async function submitToHMRC(
  ct600Xml: string,
  testMode: boolean = true,
): Promise<HMRCSubmissionResponse> {
  const endpoint = testMode ? HMRC_ENDPOINTS.test : HMRC_ENDPOINTS.live;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'text/xml' },
    body: ct600Xml,
  });

  const responseXml = await res.text();
  return parseResponse(responseXml);
}

export async function pollHMRC(
  correlationId: string,
  pollEndpoint: string,
  messageClass: string,
): Promise<HMRCSubmissionResponse> {
  const pollXml = buildPollRequest(correlationId, messageClass);

  const res = await fetch(pollEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'text/xml' },
    body: pollXml,
  });

  const responseXml = await res.text();
  return parseResponse(responseXml);
}

export async function deleteSubmission(
  correlationId: string,
  endpoint: string,
  messageClass: string,
): Promise<HMRCSubmissionResponse> {
  const deleteXml = buildDeleteRequest(correlationId, messageClass);

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'text/xml' },
    body: deleteXml,
  });

  const responseXml = await res.text();
  return parseResponse(responseXml);
}

export async function submitAndPollHMRC(
  ct600Xml: string,
  options: {
    testMode?: boolean;
    maxPolls?: number;
    pollIntervalMs?: number;
  } = {},
): Promise<HMRCSubmissionResponse> {
  const { testMode = true, maxPolls = 60, pollIntervalMs = 5000 } = options;
  const messageClass = testMode ? 'HMRC-CT-CT600-TIL' : 'HMRC-CT-CT600';
  const defaultPollEndpoint = testMode ? HMRC_POLL_ENDPOINTS.test : HMRC_POLL_ENDPOINTS.live;

  const submitResponse = await submitToHMRC(ct600Xml, testMode);

  if (submitResponse.qualifier === 'error') {
    return submitResponse;
  }

  if (submitResponse.qualifier === 'response') {
    return submitResponse;
  }

  const correlationId = submitResponse.correlationId;
  const pollEndpoint = submitResponse.pollEndpoint || defaultPollEndpoint;
  const interval = submitResponse.pollInterval
    ? submitResponse.pollInterval * 1000
    : pollIntervalMs;

  for (let i = 0; i < maxPolls; i++) {
    await new Promise((resolve) => setTimeout(resolve, interval));

    const pollResponse = await pollHMRC(correlationId, pollEndpoint, messageClass);

    if (pollResponse.qualifier === 'error') {
      return pollResponse;
    }

    if (pollResponse.qualifier === 'response') {
      await deleteSubmission(correlationId, pollEndpoint, messageClass).catch(() => {});
      return pollResponse;
    }
  }

  return {
    qualifier: 'timeout',
    correlationId,
    rawXml: '',
  };
}
