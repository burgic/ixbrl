import type { Filing } from '../types/filing.js';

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
  }

  if (!filing.priorPeriod.startDate || !filing.priorPeriod.endDate) {
    errors.push({ field: 'priorPeriod', message: 'Prior period start and end dates are required', severity: 'error' });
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
