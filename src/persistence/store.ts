import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join } from 'path';

export interface FilingRecord {
  id: string;
  companyNumber: string;
  periodStart: string;
  periodEnd: string;
  filedAt: string;
  type: 'accounts' | 'ct600';
  status: 'draft' | 'submitted' | 'accepted' | 'rejected';
  submissionRef?: string;
  correlationId?: string;

  carryForward?: {
    tradingLossesCarriedForward: number;
    caPoolCarriedForward: number;
  };

  files: {
    accountsIxbrl?: string;
    computationIxbrl?: string;
    ct600Xml?: string;
    chResponse?: string;
    hmrcResponse?: string;
  };
}

export interface CompanyProfile {
  number: string;
  name: string;
  utr?: string;
  companyAuthCode?: string;
  lastUpdated: string;
}

interface StoreData {
  version: number;
  companies: Record<string, CompanyProfile>;
  filings: FilingRecord[];
}

export class FilingStore {
  private dataDir: string;
  private storePath: string;
  private filesDir: string;
  private data: StoreData;

  constructor(dataDir: string) {
    this.dataDir = dataDir;
    this.storePath = join(dataDir, 'store.json');
    this.filesDir = join(dataDir, 'files');
    mkdirSync(this.filesDir, { recursive: true });
    this.data = this.load();
  }

  private load(): StoreData {
    if (existsSync(this.storePath)) {
      return JSON.parse(readFileSync(this.storePath, 'utf-8'));
    }
    return { version: 1, companies: {}, filings: [] };
  }

  private save(): void {
    writeFileSync(this.storePath, JSON.stringify(this.data, null, 2), 'utf-8');
  }

  saveCompany(profile: CompanyProfile): void {
    this.data.companies[profile.number] = profile;
    this.save();
  }

  getCompany(companyNumber: string): CompanyProfile | undefined {
    return this.data.companies[companyNumber];
  }

  saveFiling(record: FilingRecord): void {
    const existing = this.data.filings.findIndex((f) => f.id === record.id);
    if (existing >= 0) {
      this.data.filings[existing] = record;
    } else {
      this.data.filings.push(record);
    }
    this.save();
  }

  getFiling(id: string): FilingRecord | undefined {
    return this.data.filings.find((f) => f.id === id);
  }

  getFilingsForCompany(companyNumber: string): FilingRecord[] {
    return this.data.filings
      .filter((f) => f.companyNumber === companyNumber)
      .sort((a, b) => b.periodEnd.localeCompare(a.periodEnd));
  }

  getLatestFiling(companyNumber: string, type: 'accounts' | 'ct600'): FilingRecord | undefined {
    return this.data.filings
      .filter((f) => f.companyNumber === companyNumber && f.type === type)
      .sort((a, b) => b.periodEnd.localeCompare(a.periodEnd))[0];
  }

  getCarryForward(companyNumber: string): { lossesBroughtForward: number; caPoolBroughtForward: number } | undefined {
    const latest = this.getLatestFiling(companyNumber, 'ct600');
    if (!latest?.carryForward) return undefined;
    return {
      lossesBroughtForward: latest.carryForward.tradingLossesCarriedForward,
      caPoolBroughtForward: latest.carryForward.caPoolCarriedForward,
    };
  }

  saveFile(filingId: string, filename: string, content: string): string {
    const dir = join(this.filesDir, filingId);
    mkdirSync(dir, { recursive: true });
    const filePath = join(dir, filename);
    writeFileSync(filePath, content, 'utf-8');
    return filePath;
  }

  readFile(filingId: string, filename: string): string | undefined {
    const filePath = join(this.filesDir, filingId, filename);
    if (!existsSync(filePath)) return undefined;
    return readFileSync(filePath, 'utf-8');
  }

  updateFilingStatus(id: string, status: FilingRecord['status'], submissionRef?: string): void {
    const filing = this.data.filings.find((f) => f.id === id);
    if (filing) {
      filing.status = status;
      if (submissionRef) filing.submissionRef = submissionRef;
      this.save();
    }
  }

  generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
  }
}
