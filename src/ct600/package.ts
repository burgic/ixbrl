import type { CT600Filing, TaxComputationResult, CT600Boxes } from './types.js';
import { computeTax, computeCT600Boxes } from './tax-computation.js';
import { generateComputationIxbrl } from './computation-ixbrl.js';
import { buildCT600Xml } from './ct600-xml.js';
import { generateIxbrl } from '../generator/ixbrl.js';

export interface CT600Package {
  computationResult: TaxComputationResult;
  boxes: CT600Boxes;
  accountsIxbrl: string;
  computationIxbrl: string;
  ct600Xml: string;
}

export function buildCT600Package(
  filing: CT600Filing,
  options: { testMode?: boolean; includeAccounts?: boolean } = {},
): CT600Package {
  const { testMode = true, includeAccounts = true } = options;

  const computationResult = computeTax(filing);
  const boxes = computeCT600Boxes(filing, computationResult);

  const accountsIxbrl = generateIxbrl(filing);
  const computationIxbrl = generateComputationIxbrl(filing, computationResult);

  const ct600Xml = buildCT600Xml(
    filing,
    boxes,
    computationResult,
    computationIxbrl,
    includeAccounts ? accountsIxbrl : undefined,
    testMode,
  );

  return {
    computationResult,
    boxes,
    accountsIxbrl,
    computationIxbrl,
    ct600Xml,
  };
}
