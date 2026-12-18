import type { PaperSize } from './types';

// Built-in, read-only sizes. Custom ones come from /api/settings/paper-sizes.
// isLabel=true → continuous roll, one label per page.
// isLabel=false → sheet paper; labels tile in a grid.
export const BUILTIN_PAPER_SIZES: PaperSize[] = [
  { id: 'b-50x30', name: 'Label-50x30', widthMm: 50, heightMm: 30, isLabel: true, builtin: true },
  { id: 'b-50x25', name: 'Label-50x25', widthMm: 50, heightMm: 25, isLabel: true, builtin: true },
  { id: 'b-38x25', name: 'Label-38x25', widthMm: 38, heightMm: 25, isLabel: true, builtin: true },
  { id: 'b-75x50', name: 'Label-75x50', widthMm: 75, heightMm: 50, isLabel: true, builtin: true },
  { id: 'b-100x50', name: 'Label-100x50', widthMm: 100, heightMm: 50, isLabel: true, builtin: true },
  { id: 'b-100x150', name: 'Shipping-100x150', widthMm: 100, heightMm: 150, isLabel: true, builtin: true },
  { id: 'b-a4', name: 'A4', widthMm: 210, heightMm: 297, isLabel: false, builtin: true },
  { id: 'b-letter', name: 'Letter', widthMm: 216, heightMm: 279, isLabel: false, builtin: true },
];

export const LABEL_PRESETS = [
  { name: '50 × 30', w: 50, h: 30 },
  { name: '50 × 25', w: 50, h: 25 },
  { name: '38 × 25', w: 38, h: 25 },
  { name: '75 × 50', w: 75, h: 50 },
  { name: '100 × 50', w: 100, h: 50 },
  { name: '100 × 150', w: 100, h: 150 },
];

export function resolvePaper(name: string, custom: PaperSize[]): PaperSize {
  return (
    custom.find((p) => p.name === name) ??
    BUILTIN_PAPER_SIZES.find((p) => p.name === name) ??
    BUILTIN_PAPER_SIZES[0]!
  );
}

/** How many labels fit on one sheet (sheet paper only). */
export function sheetLayout(paper: PaperSize, labelW: number, labelH: number, marginMm = 8, gapMm = 2) {
  const usableW = paper.widthMm - marginMm * 2;
  const usableH = paper.heightMm - marginMm * 2;
  const cols = Math.max(1, Math.floor((usableW + gapMm) / (labelW + gapMm)));
  const rows = Math.max(1, Math.floor((usableH + gapMm) / (labelH + gapMm)));
  return { cols, rows, perPage: cols * rows, marginMm, gapMm };
}
