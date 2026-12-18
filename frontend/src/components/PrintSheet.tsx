import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { PaperSize, SampleField } from '../lib/types';
import type { Row } from '../lib/fields';
import { sheetLayout } from '../lib/paper';
import { LabelPreview } from './LabelPreview';

/**
 * Off-screen print container. Mounted into #print-root (outside the app) so
 * @media print can hide the app and show only these pages. @page is injected
 * per job so each label (roll) or sheet (A4) maps to one physical page.
 */
export function PrintSheet({ width, height, fields, rows, mapping, paper }: {
  width: number; height: number; fields: SampleField[]; rows: Row[]; mapping: Record<string, string>; paper: PaperSize;
}) {
  let root = document.getElementById('print-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'print-root';
    document.body.appendChild(root);
  }

  const pageW = paper.isLabel ? width : paper.widthMm;
  const pageH = paper.isLabel ? height : paper.heightMm;

  useEffect(() => {
    const style = document.createElement('style');
    style.id = 'print-page-style';
    style.textContent = `@page { size: ${pageW}mm ${pageH}mm; margin: 0; }`;
    document.head.appendChild(style);
    return () => style.remove();
  }, [pageW, pageH]);

  let pages: Row[][];
  let layout: ReturnType<typeof sheetLayout> | null = null;
  if (paper.isLabel) {
    pages = rows.map((r) => [r]);
  } else {
    layout = sheetLayout(paper, width, height);
    pages = [];
    for (let i = 0; i < rows.length; i += layout.perPage) pages.push(rows.slice(i, i + layout.perPage));
  }

  return createPortal(
    <div>
      {pages.map((page, pi) => (
        <div key={pi} className="print-page" style={{ width: `${pageW}mm`, height: `${pageH}mm` }}>
          {layout ? (
            <div style={{
              padding: `${layout.marginMm}mm`, display: 'grid',
              gridTemplateColumns: `repeat(${layout.cols}, ${width}mm)`, gap: `${layout.gapMm}mm`,
            }}>
              {page.map((r, i) => (
                <div key={i} style={{ outline: '0.2mm dashed #d4d4d8' }}>
                  <LabelPreview width={width} height={height} fields={fields} row={r} mapping={mapping} />
                </div>
              ))}
            </div>
          ) : (
            <LabelPreview width={width} height={height} fields={fields} row={page[0]} mapping={mapping} />
          )}
        </div>
      ))}
    </div>,
    root,
  );
}
