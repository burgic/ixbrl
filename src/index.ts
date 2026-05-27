export { generateIxbrl } from './generator/ixbrl.js';
export { validateFiling, validateCT600Filing } from './validator/validator.js';
export {
  buildAccountsSubmission,
  buildStatusRequest,
  submitToGateway,
  submitAndPoll,
  parseGatewayResponse,
} from './submission/govtalk.js';
export type {
  Filing,
  CompanyDetails,
  BalanceSheetFigures,
  BalanceSheetLine,
  PnLFigures,
  PnLLine,
  ReportingPeriod,
  Director,
  SubmissionConfig,
  CompanyAddress,
  ContactDetails,
  DirectorAdvancesNote,
  CompanyCountry,
  CompanyType,
  LegalForm,
} from './types/filing.js';
export type {
  ValidationError,
} from './validator/validator.js';
export type {
  GatewayResponse,
  GatewayError,
  AccountsSubmissionParams,
} from './submission/govtalk.js';

export { computeTax, computeCT600Boxes } from './ct600/tax-computation.js';
export { generateComputationIxbrl } from './ct600/computation-ixbrl.js';
export { buildCT600Xml, computeIRmark } from './ct600/ct600-xml.js';
export { buildCT600Package } from './ct600/package.js';
export {
  submitToHMRC,
  pollHMRC,
  submitAndPollHMRC,
} from './submission/hmrc-gateway.js';
export type {
  CT600Filing,
  TaxData,
  TaxAddBacks,
  CapitalAllowancesInput,
  LossesInput,
  RDClaimInput,
  HMRCCredentials,
  TaxComputationResult,
  CapitalAllowancesComputed,
  RDComputationResult,
  FinancialYearSplit,
  CT600Boxes,
} from './ct600/types.js';
export type {
  CT600Package,
} from './ct600/package.js';
export type {
  HMRCSubmissionResponse,
  HMRCError,
} from './submission/hmrc-gateway.js';

export { parseCT600Xml, parseCT600FromIxbrl, extractCarryForward } from './ct600/parse-ct600.js';
export type { PriorCT600Data, CarryForwardValues } from './ct600/parse-ct600.js';

export { FilingStore } from './persistence/store.js';
export type { FilingRecord, CompanyProfile } from './persistence/store.js';
