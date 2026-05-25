import { writeFileSync } from 'fs';
import { resolve } from 'path';
import { generateIxbrl } from '../src/generator/ixbrl.js';
import { validateFiling } from '../src/validator/validator.js';
import { sampleFiling } from './sample-data.js';

const errors = validateFiling(sampleFiling);

if (errors.length > 0) {
  console.log('Validation results:');
  for (const err of errors) {
    console.log(`  [${err.severity}] ${err.field}: ${err.message}`);
  }

  const hasErrors = errors.some((e) => e.severity === 'error');
  if (hasErrors) {
    console.error('\nFiling has validation errors. Fix before generating.');
    process.exit(1);
  }
}

console.log('Generating iXBRL...');
const ixbrl = generateIxbrl(sampleFiling);

const outputPath = resolve(import.meta.dirname, '..', 'output', 'accounts.html');
const { mkdirSync } = await import('fs');
mkdirSync(resolve(import.meta.dirname, '..', 'output'), { recursive: true });
writeFileSync(outputPath, ixbrl, 'utf-8');

console.log(`Generated iXBRL file: ${outputPath}`);
console.log(`File size: ${(ixbrl.length / 1024).toFixed(1)} KB`);
