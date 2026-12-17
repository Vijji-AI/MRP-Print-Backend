import * as XLSX from 'xlsx';
import type { Row } from './fields';

export interface Sheet { name: string; headers: string[]; rows: Row[] }

/** Parse .xlsx / .xls / .csv into string rows keyed by header. */
export async function parseSpreadsheet(file: File): Promise<Sheet[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellDates: true });
  return wb.SheetNames.map((name) => {
    const ws = wb.Sheets[name]!;
    const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '', raw: false, dateNF: 'dd/mm/yyyy' });
    const headers = (XLSX.utils.sheet_to_json<string[]>(ws, { header: 1 })[0] ?? []).map((h) => String(h ?? '').trim()).filter(Boolean);
    const rows: Row[] = raw
      .map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.trim(), String(v ?? '').trim()])))
      .filter((r) => Object.values(r).some((v) => v !== ''));
    return { name, headers, rows };
  });
}

/** Parse pasted TSV/CSV text (e.g. copied from Excel / Google Sheets). */
export function parsePasted(text: string): Sheet {
  const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.trim() !== '');
  const sep = lines[0]?.includes('\t') ? '\t' : ',';
  const headers = (lines[0] ?? '').split(sep).map((h) => h.trim());
  const rows = lines.slice(1).map((l) => {
    const cells = l.split(sep);
    return Object.fromEntries(headers.map((h, i) => [h, (cells[i] ?? '').trim()]));
  });
  return { name: 'Pasted', headers, rows };
}

/** Downloadable template with the columns a sample needs. */
export function downloadTemplate(columns: string[], sampleName: string, example?: Row) {
  const cols = [...columns, 'qty'];
  const ws = XLSX.utils.aoa_to_sheet([
    cols,
    cols.map((c) => (c === 'qty' ? '1' : example?.[c] ?? '')),
  ]);
  ws['!cols'] = cols.map(() => ({ wch: 22 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Products');
  XLSX.writeFile(wb, `${sampleName.replace(/[^\w-]+/g, '_') || 'template'}-template.xlsx`);
}

export function exportRows(filename: string, rows: Record<string, unknown>[]) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Export');
  XLSX.writeFile(wb, filename);
}
