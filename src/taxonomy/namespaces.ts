export const TAXONOMY_DATE = '2024-01-01';

export const NS = {
  xhtml: 'http://www.w3.org/1999/xhtml',
  ix: 'http://www.xbrl.org/2013/inlineXBRL',
  link: 'http://www.xbrl.org/2003/linkbase',
  xlink: 'http://www.w3.org/1999/xlink',
  xbrli: 'http://www.xbrl.org/2003/instance',
  xbrldi: 'http://xbrl.org/2006/xbrldi',
  ixt2: 'http://www.xbrl.org/inlineXBRL/transformation/2011-07-31',
  iso4217: 'http://www.xbrl.org/2003/iso4217',

  'uk-core': `http://xbrl.frc.org.uk/fr/${TAXONOMY_DATE}/core`,
  'uk-bus': `http://xbrl.frc.org.uk/cd/${TAXONOMY_DATE}/business`,
  'uk-geo': `http://xbrl.frc.org.uk/cd/${TAXONOMY_DATE}/countries`,
  'uk-direp': `http://xbrl.frc.org.uk/reports/${TAXONOMY_DATE}/direp`,
  'uk-aurep': `http://xbrl.frc.org.uk/reports/${TAXONOMY_DATE}/aurep`,
  'uk-accrep': `http://xbrl.frc.org.uk/reports/${TAXONOMY_DATE}/accrep`,
} as const;

export const SCHEMA_REF = `https://xbrl.frc.org.uk/FRS-102/${TAXONOMY_DATE}/FRS-102-${TAXONOMY_DATE}.xsd`;

export const ENTITY_SCHEME = 'http://www.companieshouse.gov.uk/';

export const NAMESPACE_PREFIXES: Record<string, string> = {
  [NS.xhtml]: '',
  [NS.ix]: 'ix',
  [NS.link]: 'link',
  [NS.xlink]: 'xlink',
  [NS.xbrli]: 'xbrli',
  [NS.xbrldi]: 'xbrldi',
  [NS.ixt2]: 'ixt2',
  [NS.iso4217]: 'iso4217',
  [NS['uk-core']]: 'uk-core',
  [NS['uk-bus']]: 'uk-bus',
  [NS['uk-geo']]: 'uk-geo',
  [NS['uk-direp']]: 'uk-direp',
  [NS['uk-aurep']]: 'uk-aurep',
  [NS['uk-accrep']]: 'uk-accrep',
};
