import type { TaxonomyConcept } from '../taxonomy/concepts.js';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function formatMoney(value: number): string {
  const abs = Math.abs(value);
  const formatted = abs.toLocaleString('en-GB');
  if (value < 0) {
    return `(${formatted})`;
  }
  return formatted;
}

export function renderMoneyFact(
  concept: TaxonomyConcept,
  value: number,
  contextRef: string,
): string {
  const absValue = Math.abs(value);
  const needsSign = concept.signReversed && value > 0;
  const signAttr = needsSign ? ' sign="-"' : '';
  const displayValue = formatMoney(value);

  return `<ix:nonFraction name="${concept.tag}" contextRef="${contextRef}" unitRef="${concept.unitRef || 'GBP'}" format="ixt2:numdotdecimal" decimals="${concept.decimals || '0'}" scale="0"${signAttr}>${absValue}</ix:nonFraction>`;
}

export function renderMoneyFactWithDisplay(
  concept: TaxonomyConcept,
  value: number,
  contextRef: string,
): string {
  const absValue = Math.abs(value);
  const needsSign = concept.signReversed && value > 0;
  const signAttr = needsSign ? ' sign="-"' : '';
  const displayValue = formatMoney(value);

  if (value < 0) {
    return `(<ix:nonFraction name="${concept.tag}" contextRef="${contextRef}" unitRef="${concept.unitRef || 'GBP'}" format="ixt2:numdotdecimal" decimals="${concept.decimals || '0'}" scale="0"${signAttr}>${absValue}</ix:nonFraction>)`;
  }

  return `<ix:nonFraction name="${concept.tag}" contextRef="${contextRef}" unitRef="${concept.unitRef || 'GBP'}" format="ixt2:numdotdecimal" decimals="${concept.decimals || '0'}" scale="0"${signAttr}>${absValue}</ix:nonFraction>`;
}

export function renderHiddenMoneyFact(
  concept: TaxonomyConcept,
  value: number,
  contextRef: string,
): string {
  const absValue = Math.abs(value);
  const needsSign = concept.signReversed && value > 0;
  const signAttr = needsSign ? ' sign="-"' : '';

  return `          <ix:nonFraction name="${concept.tag}" contextRef="${contextRef}" unitRef="${concept.unitRef || 'GBP'}" format="ixt2:numdotdecimal" decimals="${concept.decimals || '0'}" scale="0"${signAttr}>${absValue}</ix:nonFraction>`;
}

export function renderStringFact(
  tag: string,
  value: string,
  contextRef: string,
): string {
  return `<ix:nonNumeric name="${tag}" contextRef="${contextRef}">${escapeXml(value)}</ix:nonNumeric>`;
}

export function renderHiddenStringFact(
  tag: string,
  value: string,
  contextRef: string,
): string {
  return `          <ix:nonNumeric name="${tag}" contextRef="${contextRef}">${escapeXml(value)}</ix:nonNumeric>`;
}

export function renderDateFact(
  tag: string,
  dateStr: string,
  contextRef: string,
): string {
  const date = new Date(dateStr + 'T00:00:00');
  const day = date.getDate();
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  const displayDate = `${day} ${month} ${year}`;

  return `<ix:nonNumeric name="${tag}" contextRef="${contextRef}" format="ixt2:datedaymonthyearen">${displayDate}</ix:nonNumeric>`;
}

export function renderHiddenDateFact(
  tag: string,
  dateStr: string,
  contextRef: string,
): string {
  const date = new Date(dateStr + 'T00:00:00');
  const day = date.getDate();
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  const displayDate = `${day} ${month} ${year}`;

  return `          <ix:nonNumeric name="${tag}" contextRef="${contextRef}" format="ixt2:datedaymonthyearen">${displayDate}</ix:nonNumeric>`;
}

export function renderBoolFact(
  tag: string,
  value: boolean,
  contextRef: string,
): string {
  return `<ix:nonNumeric name="${tag}" contextRef="${contextRef}">${value}</ix:nonNumeric>`;
}

export function renderHiddenBoolFact(
  tag: string,
  value: boolean,
  contextRef: string,
): string {
  return `          <ix:nonNumeric name="${tag}" contextRef="${contextRef}">${value}</ix:nonNumeric>`;
}

export function renderCountFact(
  tag: string,
  value: number,
  contextRef: string,
): string {
  return `<ix:nonFraction name="${tag}" contextRef="${contextRef}" unitRef="pure" decimals="0">${value}</ix:nonFraction>`;
}

export function renderHiddenCountFact(
  tag: string,
  value: number,
  contextRef: string,
): string {
  return `          <ix:nonFraction name="${tag}" contextRef="${contextRef}" unitRef="pure" decimals="0">${value}</ix:nonFraction>`;
}
