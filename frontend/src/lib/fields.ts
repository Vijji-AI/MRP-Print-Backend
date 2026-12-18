import type { FieldKind, SampleField } from './types';
import { uid } from './format';

export const FIELD_KINDS: { kind: FieldKind; name: string; hint: string; defaults: Partial<SampleField> }[] = [
  { kind: 'product', name: 'Product name', hint: 'Main product line', defaults: { label: 'Product', columnKey: 'product', fontSize: 14, bold: true, align: 'center' } },
  { kind: 'mrp', name: 'MRP / Price', hint: 'Printed as “MRP Rs. 120”', defaults: { label: 'MRP', columnKey: 'mrp', fontSize: 13, bold: true, align: 'center' } },
  { kind: 'sku', name: 'SKU / Batch', hint: 'Code shown as text', defaults: { label: 'SKU', columnKey: 'sku', fontSize: 9, align: 'center' } },
  { kind: 'date', name: 'Date', hint: 'Mfg / Exp / Packed', defaults: { label: 'Mfg', columnKey: 'date', fontSize: 9, align: 'center' } },
  { kind: 'barcode', name: 'Barcode', hint: 'CODE128 bars', defaults: { label: 'Barcode', columnKey: 'barcode', align: 'center' } },
  { kind: 'qrcode', name: 'QR code', hint: 'Link or any text', defaults: { label: 'QR', columnKey: 'qr', align: 'center' } },
  { kind: 'text', name: 'Static text', hint: 'Same on every label', defaults: { label: 'Brand', staticValue: 'Your Brand', fontSize: 10, bold: true, align: 'center' } },
  { kind: 'custom', name: 'Custom column', hint: 'Any spreadsheet column', defaults: { label: 'Weight', columnKey: 'weight', fontSize: 9, align: 'center' } },
];

export const kindMeta = (k: FieldKind) => FIELD_KINDS.find((f) => f.kind === k)!;

export function newField(kind: FieldKind): SampleField {
  return { id: uid(), kind, label: '', ...kindMeta(kind).defaults } as SampleField;
}

export const DEFAULT_FIELDS = (): SampleField[] => [
  newField('text'),
  newField('product'),
  newField('mrp'),
  newField('barcode'),
];

export type Row = Record<string, string>;

/** Normalise header names so "Product Name", "product_name" and "PRODUCT" line up. */
export const normKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Example data used in the editor preview when no spreadsheet is loaded. */
export const SAMPLE_ROW: Row = {
  product: 'Organic Basmati Rice 1kg',
  mrp: '245',
  sku: 'RICE-BSM-001',
  date: new Date().toLocaleDateString('en-GB'),
  barcode: '8901234567890',
  qr: 'https://printmrp.app/p/RICE-BSM-001',
  weight: 'Net wt. 1 kg',
};

export function lookup(row: Row | undefined, key: string | undefined, mapping?: Record<string, string>) {
  if (!row || !key) return undefined;
  const mapped = mapping?.[key];
  if (mapped !== undefined && mapped in row) return row[mapped];
  if (key in row) return row[key];
  const n = normKey(key);
  const hit = Object.keys(row).find((k) => normKey(k) === n);
  return hit ? row[hit] : undefined;
}

/** The raw value a field prints (before decoration). */
export function fieldValue(f: SampleField, row?: Row, mapping?: Record<string, string>): string {
  const fromRow = lookup(row, f.columnKey, mapping);
  if (fromRow !== undefined && String(fromRow).trim() !== '') return String(fromRow).trim();
  if (f.staticValue) return f.staticValue;
  return '';
}

/** The text a field prints, with label prefix where it reads naturally. */
export function fieldDisplay(f: SampleField, value: string): string {
  if (!value) return '';
  switch (f.kind) {
    case 'mrp': {
      const v = /^\d+(\.\d+)?$/.test(value.replace(/,/g, '')) ? `Rs. ${value}` : value;
      return f.label ? `${f.label} ${v}` : v;
    }
    case 'sku':
    case 'date':
      return f.label ? `${f.label}: ${value}` : value;
    case 'custom':
      return f.label && f.columnKey ? `${f.label}: ${value}` : value;
    default:
      return value;
  }
}

export const usedColumns = (fields: SampleField[]) =>
  Array.from(new Set(fields.map((f) => f.columnKey).filter((k): k is string => !!k)));
