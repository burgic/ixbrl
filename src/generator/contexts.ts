import type { Filing, CompanyCountry } from '../types/filing.js';
import { ENTITY_SCHEME } from '../taxonomy/namespaces.js';
import { DIMENSIONS } from '../taxonomy/dimensions.js';

export interface XbrlContext {
  id: string;
  entityScheme: string;
  entityIdentifier: string;
  period: { startDate: string; endDate: string } | { instant: string };
  segments?: Array<{ dimension: string; member: string }>;
}

function mapCountryToGeo(country: CompanyCountry): string {
  const map: Record<CompanyCountry, string> = {
    'england-and-wales': 'uk-geo:EnglandWales',
    scotland: 'uk-geo:Scotland',
    'northern-ireland': 'uk-geo:NorthernIreland',
  };
  return map[country];
}

function mapLegalForm(form: string): string {
  return DIMENSIONS.legalForm.values[form as keyof typeof DIMENSIONS.legalForm.values] ?? form;
}

export function buildContexts(filing: Filing): XbrlContext[] {
  const scheme = filing.company.entityScheme || ENTITY_SCHEME;
  const companyNumber = filing.company.number;
  const contexts: XbrlContext[] = [];

  contexts.push({
    id: 'current-period',
    entityScheme: scheme,
    entityIdentifier: companyNumber,
    period: { startDate: filing.period.startDate, endDate: filing.period.endDate },
  });

  contexts.push({
    id: 'previous-period',
    entityScheme: scheme,
    entityIdentifier: companyNumber,
    period: { startDate: filing.priorPeriod.startDate, endDate: filing.priorPeriod.endDate },
  });

  contexts.push({
    id: 'current-period-end',
    entityScheme: scheme,
    entityIdentifier: companyNumber,
    period: { instant: filing.period.endDate },
  });

  contexts.push({
    id: 'previous-period-end',
    entityScheme: scheme,
    entityIdentifier: companyNumber,
    period: { instant: filing.priorPeriod.endDate },
  });

  contexts.push({
    id: 'report-date',
    entityScheme: scheme,
    entityIdentifier: companyNumber,
    period: { instant: filing.signing.date },
  });

  contexts.push({
    id: 'accounting-standards',
    entityScheme: scheme,
    entityIdentifier: companyNumber,
    period: { startDate: filing.period.startDate, endDate: filing.period.endDate },
    segments: [
      {
        dimension: DIMENSIONS.accountingStandards.dimension,
        member: DIMENSIONS.accountingStandards.values['micro-entities'],
      },
    ],
  });

  contexts.push({
    id: 'accounts-type',
    entityScheme: scheme,
    entityIdentifier: companyNumber,
    period: { startDate: filing.period.startDate, endDate: filing.period.endDate },
    segments: [
      {
        dimension: DIMENSIONS.accountsType.dimension,
        member: DIMENSIONS.accountsType.values['full-accounts'],
      },
    ],
  });

  contexts.push({
    id: 'accounts-status',
    entityScheme: scheme,
    entityIdentifier: companyNumber,
    period: { startDate: filing.period.startDate, endDate: filing.period.endDate },
    segments: [
      {
        dimension: DIMENSIONS.accountsStatus.dimension,
        member: DIMENSIONS.accountsStatus.values['audit-exempt-no-accountants-report'],
      },
    ],
  });

  contexts.push({
    id: 'entity-legal-form',
    entityScheme: scheme,
    entityIdentifier: companyNumber,
    period: { startDate: filing.period.startDate, endDate: filing.period.endDate },
    segments: [
      {
        dimension: DIMENSIONS.legalForm.dimension,
        member: mapLegalForm(filing.company.formation.form),
      },
    ],
  });

  contexts.push({
    id: 'entity-country',
    entityScheme: scheme,
    entityIdentifier: companyNumber,
    period: { startDate: filing.period.startDate, endDate: filing.period.endDate },
    segments: [
      {
        dimension: DIMENSIONS.countriesRegions.dimension,
        member: mapCountryToGeo(filing.company.formation.country),
      },
    ],
  });

  filing.directors.forEach((_, i) => {
    contexts.push({
      id: `director-${i + 1}`,
      entityScheme: scheme,
      entityIdentifier: companyNumber,
      period: { startDate: filing.period.startDate, endDate: filing.period.endDate },
      segments: [
        {
          dimension: DIMENSIONS.entityOfficers.dimension,
          member: `${DIMENSIONS.entityOfficers.valuePrefix}${i + 1}`,
        },
      ],
    });
  });

  contexts.push({
    id: 'signing-officer',
    entityScheme: scheme,
    entityIdentifier: companyNumber,
    period: { startDate: filing.period.startDate, endDate: filing.period.endDate },
    segments: [
      {
        dimension: DIMENSIONS.entityOfficers.dimension,
        member: `${DIMENSIONS.entityOfficers.valuePrefix}${filing.signing.signatoryDirectorIndex + 1}`,
      },
    ],
  });

  if (filing.company.address) {
    contexts.push({
      id: 'contact-country',
      entityScheme: scheme,
      entityIdentifier: companyNumber,
      period: { startDate: filing.period.startDate, endDate: filing.period.endDate },
      segments: [
        {
          dimension: DIMENSIONS.countriesRegions.dimension,
          member: 'uk-geo:UnitedKingdom',
        },
      ],
    });
  }

  if (filing.company.contact?.phone) {
    contexts.push({
      id: 'phone',
      entityScheme: scheme,
      entityIdentifier: companyNumber,
      period: { startDate: filing.period.startDate, endDate: filing.period.endDate },
      segments: [
        {
          dimension: DIMENSIONS.phoneNumberType.dimension,
          member:
            DIMENSIONS.phoneNumberType.values[
              filing.company.contact.phone.type as keyof typeof DIMENSIONS.phoneNumberType.values
            ],
        },
      ],
    });
  }

  contexts.push({
    id: 'equity-shares-current',
    entityScheme: scheme,
    entityIdentifier: companyNumber,
    period: { instant: filing.period.endDate },
    segments: [
      {
        dimension: DIMENSIONS.equityClasses.dimension,
        member: DIMENSIONS.equityClasses.values['ordinary-shares'],
      },
    ],
  });

  contexts.push({
    id: 'equity-shares-prior',
    entityScheme: scheme,
    entityIdentifier: companyNumber,
    period: { instant: filing.priorPeriod.endDate },
    segments: [
      {
        dimension: DIMENSIONS.equityClasses.dimension,
        member: DIMENSIONS.equityClasses.values['ordinary-shares'],
      },
    ],
  });

  contexts.push({
    id: 'creditors-within-one-year',
    entityScheme: scheme,
    entityIdentifier: companyNumber,
    period: { instant: filing.period.endDate },
    segments: [
      {
        dimension: DIMENSIONS.maturities.dimension,
        member: DIMENSIONS.maturities.values['within-one-year'],
      },
    ],
  });

  contexts.push({
    id: 'creditors-within-one-year-prior',
    entityScheme: scheme,
    entityIdentifier: companyNumber,
    period: { instant: filing.priorPeriod.endDate },
    segments: [
      {
        dimension: DIMENSIONS.maturities.dimension,
        member: DIMENSIONS.maturities.values['within-one-year'],
      },
    ],
  });

  contexts.push({
    id: 'creditors-after-one-year',
    entityScheme: scheme,
    entityIdentifier: companyNumber,
    period: { instant: filing.period.endDate },
    segments: [
      {
        dimension: DIMENSIONS.maturities.dimension,
        member: DIMENSIONS.maturities.values['after-one-year'],
      },
    ],
  });

  contexts.push({
    id: 'creditors-after-one-year-prior',
    entityScheme: scheme,
    entityIdentifier: companyNumber,
    period: { instant: filing.priorPeriod.endDate },
    segments: [
      {
        dimension: DIMENSIONS.maturities.dimension,
        member: DIMENSIONS.maturities.values['after-one-year'],
      },
    ],
  });

  return contexts;
}

export function renderContext(ctx: XbrlContext): string {
  const segmentXml = ctx.segments
    ? `
          <xbrli:segment>
${ctx.segments.map((s) => `            <xbrldi:explicitMember dimension="${s.dimension}">${s.member}</xbrldi:explicitMember>`).join('\n')}
          </xbrli:segment>`
    : '';

  const periodXml =
    'instant' in ctx.period
      ? `
        <xbrli:period>
          <xbrli:instant>${ctx.period.instant}</xbrli:instant>
        </xbrli:period>`
      : `
        <xbrli:period>
          <xbrli:startDate>${ctx.period.startDate}</xbrli:startDate>
          <xbrli:endDate>${ctx.period.endDate}</xbrli:endDate>
        </xbrli:period>`;

  return `      <xbrli:context id="${ctx.id}">
        <xbrli:entity>
          <xbrli:identifier scheme="${ctx.entityScheme}">${ctx.entityIdentifier}</xbrli:identifier>${segmentXml}
        </xbrli:entity>${periodXml}
      </xbrli:context>`;
}
