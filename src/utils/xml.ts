export function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function formatMoney(value: number): string {
  const abs = Math.abs(value);
  const formatted = abs.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  return value < 0 ? `(${formatted})` : formatted;
}

export function formatDateLong(dateStr: string): string {
  const date = new Date(dateStr + 'T00:00:00');
  const day = date.getDate();
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  return `${day} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

export function extractTag(xml: string, tag: string): string | undefined {
  const regex = new RegExp(`<(?:[\\w-]+:)?${tag}[^>]*>([^<]*)</(?:[\\w-]+:)?${tag}>`, 'i');
  return xml.match(regex)?.[1]?.trim();
}

export function extractTagContent(xml: string, tag: string): string | undefined {
  const regex = new RegExp(`<(?:[\\w-]+:)?${tag}[^>]*>(.*?)</(?:[\\w-]+:)?${tag}>`, 'is');
  return xml.match(regex)?.[1];
}

export function extractAttribute(xml: string, tag: string, attr: string): string | undefined {
  const regex = new RegExp(`<(?:[\\w-]+:)?${tag}[^>]*?${attr}="([^"]*)"`, 'i');
  return xml.match(regex)?.[1];
}
