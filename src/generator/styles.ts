export const IXBRL_STYLES = `
    body {
      font-family: Arial, Helvetica, sans-serif;
      font-size: 10pt;
      color: #000;
      margin: 0;
      padding: 20px;
    }
    .hidden { display: none; }
    .page {
      max-width: 800px;
      margin: 0 auto 40px auto;
      page-break-after: always;
    }
    .page:last-child { page-break-after: avoid; }
    .titlepage {
      text-align: center;
      padding-top: 120px;
    }
    .titlepage .company-number {
      font-size: 10pt;
      margin-bottom: 40px;
    }
    .titlepage .company-name {
      font-size: 18pt;
      font-weight: bold;
      margin-bottom: 20px;
    }
    .titlepage .title {
      font-size: 14pt;
      font-weight: bold;
      margin-bottom: 10px;
    }
    .titlepage .subtitle {
      font-size: 12pt;
      margin-bottom: 40px;
    }
    .section-header {
      font-size: 14pt;
      font-weight: bold;
      border-bottom: 2px solid #000;
      padding-bottom: 4px;
      margin-bottom: 16px;
      margin-top: 24px;
    }
    .page-header {
      border-bottom: 1px solid #000;
      padding-bottom: 4px;
      margin-bottom: 16px;
    }
    .page-header .company-name {
      font-weight: bold;
      font-size: 11pt;
    }
    .page-header .page-title {
      font-size: 11pt;
    }
    .page-header .page-subtitle {
      font-size: 10pt;
      font-style: italic;
    }
    table.sheet {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 16px;
    }
    table.sheet td, table.sheet th {
      padding: 3px 8px;
      vertical-align: top;
    }
    table.sheet .label { text-align: left; }
    table.sheet .note-col { text-align: center; width: 40px; }
    table.sheet .value {
      text-align: right;
      width: 100px;
      white-space: nowrap;
    }
    table.sheet .heading { font-weight: bold; }
    table.sheet .total {
      font-weight: bold;
    }
    table.sheet .total .value {
      border-top: 1px solid #000;
      border-bottom: 3px double #000;
    }
    table.sheet .subtotal .value {
      border-top: 1px solid #000;
    }
    table.sheet .indent { padding-left: 24px; }
    table.sheet .spacer { height: 8px; }
    .info-table {
      width: 100%;
      margin-bottom: 12px;
    }
    .info-table td {
      padding: 3px 8px;
      vertical-align: top;
    }
    .info-table .label {
      font-weight: bold;
      width: 200px;
    }
    .statutory-note {
      margin-top: 16px;
      margin-bottom: 8px;
      line-height: 1.5;
    }
    .signature-block {
      margin-top: 24px;
    }
    hr { border: none; border-top: 1px solid #000; }
`;
