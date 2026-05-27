import type { Filing } from '../types/filing.js';
import type { CT600Filing } from '../ct600/types.js';

export interface ValidationError {
  field: string;
  message: string;
  severity: 'error' | 'warning';
}

export function validateFiling(filing: Filing): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!filing.company.name) {
    errors.push({ field: 'company.name', message: 'Company name is required', severity: 'error' });
  }

  if (!filing.company.number || !/^[A-Z]{0,2}\d{6,8}$/.test(filing.company.number)) {
    errors.push({
      field: 'company.number',
      message: 'Company number must be a valid Companies House registration number',
      severity: 'error',
    });
  }

  if (!filing.period.startDate || !filing.period.endDate) {
    errors.push({ field: 'period', message: 'Reporting period start and end dates are required', severity: 'error' });
  } else {
    const start = new Date(filing.period.startDate);
    const end = new Date(filing.period.endDate);
    if (start >= end) {
      errors.push({ field: 'period', message: 'Period start date must be before end date', severity: 'error' });
    }
    const monthsDiff = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
    if (monthsDiff > 18) {
      errors.push({ field: 'period', message: 'Accounting period must not exceed 18 months', severity: 'error' });
    }
  }

  if (!filing.priorPeriod.startDate || !filing.priorPeriod.endDate) {
    errors.push({ field: 'priorPeriod', message: 'Prior period start and end dates are required', severity: 'error' });
  } else {
    const priorStart = new Date(filing.priorPeriod.startDate);
    const priorEnd = new Date(filing.priorPeriod.endDate);
    if (priorStart >= priorEnd) {
      errors.push({ field: 'priorPeriod', message: 'Prior period start date must be before end date', severity: 'error' });
    }
  }

  if (filing.directors.length === 0) {
    errors.push({ field: 'directors', message: 'At least one director is required', severity: 'error' });
  }

  if (filing.signing.signatoryDirectorIndex < 0 || filing.signing.signatoryDirectorIndex >= filing.directors.length) {
    errors.push({
      field: 'signing.signatoryDirectorIndex',
      message: 'Signatory director index must reference a valid director',
      severity: 'error',
    });
  }

  if (!filing.signing.date) {
    errors.push({ field: 'signing.date', message: 'Signing date is required', severity: 'error' });
  }

  const bs = filing.balanceSheet.current;
  if (bs.netAssets === undefined) {
    errors.push({ field: 'balanceSheet.current.netAssets', message: 'Net assets is required', severity: 'error' });
  }
  if (bs.equity === undefined) {
    errors.push({ field: 'balanceSheet.current.equity', message: 'Total equity is required', severity: 'error' });
  }

  if (bs.netAssets !== undefined && bs.equity !== undefined && bs.netAssets !== bs.equity) {
    errors.push({
      field: 'balanceSheet',
      message: `Net assets (${bs.netAssets}) must equal total equity (${bs.equity})`,
      severity: 'error',
    });
  }

  if (bs.currentAssets !== undefined) {
    const computedCurrentAssets = (bs.debtors ?? 0) + (bs.cashAtBank ?? 0) + (bs.prepaymentsAndAccruedIncome ?? 0);
    if (computedCurrentAssets > 0 && bs.currentAssets !== computedCurrentAssets) {
      errors.push({
        field: 'balanceSheet.current.currentAssets',
        message: `Current assets (${bs.currentAssets}) should equal sum of components (${computedCurrentAssets})`,
        severity: 'warning',
      });
    }
  }

  if (bs.netCurrentAssets !== undefined && bs.currentAssets !== undefined && bs.creditorsWithinOneYear !== undefined) {
    const expected = bs.currentAssets - bs.creditorsWithinOneYear;
    if (bs.netCurrentAssets !== expected) {
      errors.push({
        field: 'balanceSheet.current.netCurrentAssets',
        message: `Net current assets (${bs.netCurrentAssets}) should equal current assets (${bs.currentAssets}) minus creditors within one year (${bs.creditorsWithinOneYear})`,
        severity: 'warning',
      });
    }
  }

  if (bs.equity !== undefined && bs.shareCapital !== undefined && bs.profitAndLossAccount !== undefined) {
    const expectedEquity = bs.shareCapital + bs.profitAndLossAccount;
    if (bs.equity !== expectedEquity) {
      errors.push({
        field: 'balanceSheet.current.equity',
        message: `Equity (${bs.equity}) should equal share capital (${bs.shareCapital}) plus P&L reserve (${bs.profitAndLossAccount})`,
        severity: 'warning',
      });
    }
  }

  const bsPrior = filing.balanceSheet.prior;
  if (bsPrior.netAssets !== undefined && bsPrior.equity !== undefined && bsPrior.netAssets !== bsPrior.equity) {
    errors.push({
      field: 'balanceSheet.prior',
      message: `Prior period net assets (${bsPrior.netAssets}) must equal total equity (${bsPrior.equity})`,
      severity: 'error',
    });
  }

  if (filing.notes.employeesAverage.current < 0) {
    errors.push({
      field: 'notes.employeesAverage.current',
      message: 'Average employees must be non-negative',
      severity: 'error',
    });
  }

  if (!filing.company.address.line1) {
    errors.push({ field: 'company.address.line1', message: 'Registered office address line 1 is required', severity: 'error' });
  }
  if (!filing.company.address.city) {
    errors.push({ field: 'company.address.city', message: 'Registered office city is required', severity: 'error' });
  }
  if (!filing.company.address.postcode) {
    errors.push({ field: 'company.address.postcode', message: 'Registered office postcode is required', severity: 'error' });
  }

  if (filing.company.sicCodes.length === 0) {
    errors.push({ field: 'company.sicCodes', message: 'At least one SIC code is required', severity: 'warning' });
  }

  return errors;
}

export function validateCT600Filing(filing: CT600Filing): ValidationError[] {
  const errors = validateFiling(filing);

  if (!filing.tax.utr || !/^\d{10}$/.test(filing.tax.utr)) {
    errors.push({
      field: 'tax.utr',
      message: 'UTR must be a 10-digit number',
      severity: 'error',
    });
  }

  if (filing.tax.utr === '0000000000') {
    errors.push({
      field: 'tax.utr',
      message: 'UTR is a placeholder — replace with real UTR before live submission',
      severity: 'warning',
    });
  }

  if (!filing.profitAndLoss) {
    errors.push({
      field: 'profitAndLoss',
      message: 'Profit and loss figures are required for CT600 filing',
      severity: 'error',
    });
  }

  if (!filing.tax.declarant.name) {
    errors.push({ field: 'tax.declarant.name', message: 'Declarant name is required', severity: 'error' });
  }

  if (!filing.tax.contact.firstName || !filing.tax.contact.surname) {
    errors.push({ field: 'tax.contact', message: 'Contact first name and surname are required', severity: 'error' });
  }

  if (filing.tax.capitalAllowances.wdaRate < 0 || filing.tax.capitalAllowances.wdaRate > 1) {
    errors.push({
      field: 'tax.capitalAllowances.wdaRate',
      message: 'WDA rate must be between 0 and 1 (e.g., 0.18 for 18%)',
      severity: 'error',
    });
  }

  if (filing.tax.losses.broughtForward < 0) {
    errors.push({
      field: 'tax.losses.broughtForward',
      message: 'Losses brought forward cannot be negative',
      severity: 'error',
    });
  }

  if (filing.tax.associatedCompanies < 0) {
    errors.push({
      field: 'tax.associatedCompanies',
      message: 'Number of associated companies cannot be negative',
      severity: 'error',
    });
  }

  const period = filing.period;
  if (period.startDate && period.endDate) {
    const start = new Date(period.startDate);
    const end = new Date(period.endDate);
    const monthsDiff = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
    if (monthsDiff > 12) {
      errors.push({
        field: 'period',
        message: 'CT600 accounting periods must not exceed 12 months — split into two returns',
        severity: 'error',
      });
    }
  }

  if (filing.tax.rdClaim) {
    const rd = filing.tax.rdClaim;

    if (rd.qualifyingExpenditure < 0) {
      errors.push({
        field: 'tax.rdClaim.qualifyingExpenditure',
        message: 'Qualifying R&D expenditure cannot be negative',
        severity: 'error',
      });
    }

    if (rd.scheme === 'eris') {
      if (!rd.totalExpenditure || rd.totalExpenditure <= 0) {
        errors.push({
          field: 'tax.rdClaim.totalExpenditure',
          message: 'Total expenditure is required for ERIS to verify R&D intensity threshold',
          severity: 'error',
        });
      } else if (rd.qualifyingExpenditure / rd.totalExpenditure < 0.3) {
        errors.push({
          field: 'tax.rdClaim',
          message: `R&D intensity ratio (${((rd.qualifyingExpenditure / rd.totalExpenditure) * 100).toFixed(1)}%) is below the 30% threshold required for ERIS`,
          severity: 'error',
        });
      }
    }

    if (rd.scheme === 'merged' && rd.payeNicLiability !== undefined && rd.payeNicLiability < 0) {
      errors.push({
        field: 'tax.rdClaim.payeNicLiability',
        message: 'PAYE/NIC liability cannot be negative',
        severity: 'error',
      });
    }

    const componentSum = (rd.staffCosts ?? 0) + (rd.subcontractorCosts ?? 0) +
      (rd.consumables ?? 0) + (rd.software ?? 0) + (rd.otherQualifying ?? 0);
    if (componentSum > 0 && Math.abs(componentSum - rd.qualifyingExpenditure) > 0.01) {
      errors.push({
        field: 'tax.rdClaim',
        message: `R&D expenditure components (${componentSum.toFixed(2)}) do not sum to qualifying expenditure (${rd.qualifyingExpenditure.toFixed(2)})`,
        severity: 'warning',
      });
    }
  }

  return errors;
}
