import { TAXONOMY_DATE } from './namespaces.js';

export const DIMENSIONS = {
  accountingStandards: {
    dimension: `uk-bus:AccountingStandardsDimension`,
    values: {
      'micro-entities': 'uk-bus:Micro-entities',
      frs102: 'uk-bus:FRS102',
      frs105: 'uk-bus:Micro-entities',
    },
  },
  accountsStatus: {
    dimension: 'uk-bus:AccountsStatusDimension',
    values: {
      'audit-exempt-no-accountants-report': 'uk-bus:AuditExempt-NoAccountantsReport',
      audited: 'uk-bus:Audited',
    },
  },
  accountsType: {
    dimension: 'uk-bus:AccountsTypeDimension',
    values: {
      'abridged-accounts': 'uk-bus:AbridgedAccounts',
      'full-accounts': 'uk-bus:FullAccounts',
    },
  },
  countriesRegions: {
    dimension: 'uk-geo:CountriesRegionsDimension',
    values: {
      UK: 'uk-geo:UnitedKingdom',
      'england-and-wales': 'uk-geo:EnglandWales',
      scotland: 'uk-geo:Scotland',
      'northern-ireland': 'uk-geo:NorthernIreland',
    },
  },
  legalForm: {
    dimension: 'uk-bus:LegalFormEntityDimension',
    values: {
      'private-limited-company': 'uk-bus:PrivateLimitedCompanyLtd',
      'public-limited-company': 'uk-bus:PublicLimitedCompanyPLC',
      'limited-liability-partnership': 'uk-bus:LimitedLiabilityPartnershipLLP',
    },
  },
  entityOfficers: {
    dimension: 'uk-bus:EntityOfficersDimension',
    valuePrefix: 'uk-bus:Director',
  },
  maturities: {
    dimension: 'uk-core:MaturitiesOrExpirationPeriodsDimension',
    values: {
      'within-one-year': 'uk-core:WithinOneYear',
      'after-one-year': 'uk-core:AfterOneYear',
    },
  },
  equityClasses: {
    dimension: 'uk-core:EquityClassesDimension',
    values: {
      'ordinary-shares': 'uk-core:ShareCapitalOrdinaryShares',
      'preference-shares': 'uk-core:ShareCapitalPreferenceShares',
    },
  },
  phoneNumberType: {
    dimension: 'uk-bus:PhoneNumberTypeDimension',
    values: {
      landline: 'uk-bus:Landline',
      mobile: 'uk-bus:Mobile',
      fax: 'uk-bus:Fax',
    },
  },
  industrySector: {
    dimension: 'uk-bus:MainIndustrySectorDimension',
    values: {} as Record<string, string>,
  },
} as const;
