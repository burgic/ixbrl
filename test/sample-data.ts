import type { Filing } from '../src/types/filing.js';

export const sampleFiling: Filing = {
  company: {
    name: 'FOUR TWO STRATEGY LTD',
    number: 'SC541815',
    entityScheme: 'http://www.companieshouse.gov.uk/',
    formation: {
      country: 'scotland',
      date: '2016-08-22',
      form: 'private-limited-company',
    },
    jurisdiction: 'Scotland',
    activities: 'Management consultancy activities',
    sicCodes: ['70229'],
    isDormant: false,
    address: {
      line1: '272 Bath Street',
      city: 'Glasgow',
      postcode: 'G2 4JR',
      country: 'UK',
    },
  },
  period: {
    name: '2024',
    startDate: '2024-01-01',
    endDate: '2024-12-31',
  },
  priorPeriod: {
    name: '2023',
    startDate: '2023-01-01',
    endDate: '2023-12-31',
  },
  directors: [{ name: 'Christian Burgin' }],
  signing: {
    date: '2025-06-01',
    signatoryDirectorIndex: 0,
  },
  balanceSheet: {
    current: {
      cashAtBank: 15000,
      currentAssets: 15000,
      creditorsWithinOneYear: 2000,
      netCurrentAssets: 13000,
      totalAssetsLessCurrentLiabilities: 13000,
      netAssets: 13000,
      shareCapital: 100,
      profitAndLossAccount: 12900,
      equity: 13000,
    },
    prior: {
      cashAtBank: 10000,
      currentAssets: 10000,
      creditorsWithinOneYear: 1500,
      netCurrentAssets: 8500,
      totalAssetsLessCurrentLiabilities: 8500,
      netAssets: 8500,
      shareCapital: 100,
      profitAndLossAccount: 8400,
      equity: 8500,
    },
  },
  notes: {
    employeesAverage: { current: 1, prior: 1 },
  },
  publishPnL: false,
  softwareName: 'ixbrl-filing-tool',
  softwareVersion: '1.0.0',
};
