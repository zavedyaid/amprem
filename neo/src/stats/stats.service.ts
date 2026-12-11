import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

export interface LedgerRow {
  ts: string;
  email?: string | null;
  uid?: string | null;
  order?: string | null;
}

/**
 * Sumber kebenaran aktivitas: satu baris JSON per aktivasi premium yang berhasil.
 * Tidak memakai file counter terpisah — angka dihitung dari log ini.
 */
@Injectable()
export class StatsService {
  private readonly log = new Logger('StatsService');
  private readonly dir = path.join(process.cwd(), 'data');
  private readonly file = path.join(this.dir, 'activations.jsonl');

  constructor() {
    try {
      if (!fs.existsSync(this.dir)) fs.mkdirSync(this.dir, { recursive: true });
    } catch (e) {
      this.log.error(`gagal membuat folder data: ${(e as Error).message}`);
    }
  }

  private dayKey(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  private monthKey(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  monthName(d = new Date()): string {
    const n = d.toLocaleDateString('id-ID', { month: 'long' });
    return n.charAt(0).toUpperCase() + n.slice(1);
  }

  readLedger(): LedgerRow[] {
    let raw = '';
    try {
      if (!fs.existsSync(this.file)) return [];
      raw = fs.readFileSync(this.file, 'utf8');
    } catch (e) {
      this.log.error(`gagal membaca log aktivasi: ${(e as Error).message}`);
      return [];
    }
    const rows: LedgerRow[] = [];
    for (const line of raw.split('\n')) {
      const t = line.trim();
      if (!t) continue;
      try {
        const o = JSON.parse(t);
        if (o && typeof o === 'object') rows.push(o as LedgerRow);
      } catch {
        // baris rusak — lewati
      }
    }
    return rows;
  }

  recent(limit = 10): LedgerRow[] {
    return this.readLedger()
      .filter((r) => !isNaN(new Date(r.ts).getTime()))
      .sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime())
      .slice(0, limit);
  }

  getStats() {
    const rows = this.readLedger();
    const today = this.dayKey(new Date());
    const month = this.monthKey(new Date());
    let todayCount = 0;
    let monthCount = 0;

    for (const r of rows) {
      const d = new Date(r.ts);
      if (isNaN(d.getTime())) continue;
      if (this.dayKey(d) === today) todayCount++;
      if (this.monthKey(d) === month) monthCount++;
    }

    return { total: rows.length, today: todayCount, month: monthCount, monthName: this.monthName() };
  }

  /** Catat jawaban mentah verifyPurchase supaya kegagalan diam-diam bisa ditelusuri. */
  logVerify(entry: Record<string, unknown>): void {
    try {
      if (!fs.existsSync(this.dir)) fs.mkdirSync(this.dir, { recursive: true });
      fs.appendFileSync(path.join(this.dir, 'verify-log.jsonl'), JSON.stringify(entry) + '\n', 'utf8');
    } catch (e) {
      this.log.error(`gagal menulis verify-log: ${(e as Error).message}`);
    }
  }

  record(entry: Partial<LedgerRow>): ReturnType<StatsService['getStats']> {
    const row: LedgerRow = {
      ts: entry.ts || new Date().toISOString(),
      email: entry.email || null,
      uid: entry.uid || null,
      order: entry.order || null
    };
    try {
      fs.appendFileSync(this.file, JSON.stringify(row) + '\n', 'utf8');
    } catch (e) {
      this.log.error(`gagal menulis log aktivasi: ${(e as Error).message}`);
    }
    return this.getStats();
  }
}
