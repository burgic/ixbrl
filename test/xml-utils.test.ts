import { describe, it, expect } from 'vitest';
import { escapeXml, formatMoney, formatDateLong, extractTag, extractTagContent, extractAttribute } from '../src/utils/xml.js';

describe('escapeXml', () => {
  it('escapes all special characters', () => {
    expect(escapeXml('a & b < c > d " e \' f')).toBe('a &amp; b &lt; c &gt; d &quot; e &apos; f');
  });

  it('passes through safe strings', () => {
    expect(escapeXml('hello world')).toBe('hello world');
  });
});

describe('formatMoney', () => {
  it('formats positive values', () => {
    expect(formatMoney(1000)).toBe('1,000');
  });

  it('formats negative values in parentheses', () => {
    expect(formatMoney(-2434)).toBe('(2,434)');
  });

  it('formats zero', () => {
    expect(formatMoney(0)).toBe('0');
  });
});

describe('formatDateLong', () => {
  it('formats dates correctly', () => {
    expect(formatDateLong('2025-08-31')).toBe('31 August 2025');
  });

  it('formats single-digit days', () => {
    expect(formatDateLong('2025-01-01')).toBe('1 January 2025');
  });
});

describe('extractTag', () => {
  it('extracts simple tag content', () => {
    expect(extractTag('<Name>Test</Name>', 'Name')).toBe('Test');
  });

  it('handles namespace-prefixed tags', () => {
    expect(extractTag('<gt:Qualifier>response</gt:Qualifier>', 'Qualifier')).toBe('response');
  });

  it('returns undefined for missing tags', () => {
    expect(extractTag('<Foo>bar</Foo>', 'Missing')).toBeUndefined();
  });
});

describe('extractTagContent', () => {
  it('extracts multi-line content', () => {
    const xml = '<Error>\n  <Text>bad</Text>\n</Error>';
    const content = extractTagContent(xml, 'Error');
    expect(content).toContain('<Text>bad</Text>');
  });
});

describe('extractAttribute', () => {
  it('extracts attribute values', () => {
    const xml = '<ResponseEndPoint PollInterval="10">http://example.com</ResponseEndPoint>';
    expect(extractAttribute(xml, 'ResponseEndPoint', 'PollInterval')).toBe('10');
  });
});
