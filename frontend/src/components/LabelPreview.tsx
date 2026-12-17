import { memo, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import type { SampleField } from '../lib/types';
import { fieldDisplay, fieldValue, type Row } from '../lib/fields';

/** 1 mm in CSS px at 96 dpi. */
export const MM = 3.7795;

function Barcode({ value, heightMm, maxWidthMm }: { value: string; heightMm: number; maxWidthMm: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    try {
      JsBarcode(ref.current, value, {
        format: 'CODE128', displayValue: true, margin: 0, height: Math.max(12, heightMm * MM),
        fontSize: 11, textMargin: 1, width: 1.4, background: 'transparent',
      });
      // Scale to fit the label width via viewBox.
      const w = parseFloat(ref.current.getAttribute('width') ?? '') || 100;
      const h = parseFloat(ref.current.getAttribute('height') ?? '') || 40;
      ref.current.setAttribute('viewBox', `0 0 ${w} ${h}`);
      ref.current.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      ref.current.style.width = `${Math.min(w, maxWidthMm * MM)}px`;
      ref.current.style.height = 'auto';
      setBad(false);
    } catch {
      setBad(true);
    }
  }, [value, heightMm, maxWidthMm]);
  if (bad) return <span className="placeholder" style={{ fontSize: 9 }}>Invalid barcode</span>;
  return <svg ref={ref} />;
}

function QR({ value, sizeMm }: { value: string; sizeMm: number }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(value, { margin: 0, width: 256, errorCorrectionLevel: 'M' })
      .then((u) => { if (live) setSrc(u); })
      .catch(() => { if (live) setSrc(''); });
    return () => { live = false; };
  }, [value]);
  const px = sizeMm * MM;
  return src ? <img src={src} width={px} height={px} alt="" /> : <span style={{ display: 'inline-block', width: px, height: px }} />;
}

export interface LabelProps {
  width: number;
  height: number;
  fields: SampleField[];
  row?: Row;
  mapping?: Record<string, string>;
  scale?: number;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  showPlaceholders?: boolean;
  className?: string;
}

/**
 * Renders a label at true physical size (mm) multiplied by `scale`.
 * Fields stack top-to-bottom; graphic fields (barcode/QR) share leftover height.
 */
export const LabelPreview = memo(function LabelPreview({
  width, height, fields, row, mapping, scale = 1, selectedId, onSelect, showPlaceholders, className = '',
}: LabelProps) {
  const graphics = fields.filter((f) => f.kind === 'barcode' || f.kind === 'qrcode').length;
  const textMm = fields
    .filter((f) => f.kind !== 'barcode' && f.kind !== 'qrcode')
    .reduce((s, f) => s + ((f.fontSize ?? 10) * 1.15) / MM, 0);
  const avail = Math.max(6, height - 3 - textMm);
  const graphicMm = graphics ? Math.max(6, Math.min(avail / graphics, height * 0.55)) : 0;

  return (
    <div style={{ width: width * MM * scale, height: height * MM * scale, flexShrink: 0 }} className={className}>
      <div
        className="label-canvas"
        style={{ width: `${width}mm`, height: `${height}mm`, transform: scale !== 1 ? `scale(${scale})` : undefined, transformOrigin: '0 0' }}
      >
        {fields.map((f) => {
          const raw = fieldValue(f, row, mapping);
          const sel = selectedId === f.id;
          const common = {
            className: `lf align-${f.align ?? 'center'} ${sel ? 'sel' : ''}`,
            style: { textAlign: f.align ?? 'center', cursor: onSelect ? 'pointer' : undefined } as CSSProperties,
            onClick: onSelect ? (e: MouseEvent) => { e.stopPropagation(); onSelect(f.id); } : undefined,
          };
          if (f.kind === 'barcode') {
            const v = raw || (showPlaceholders ? '0000000000' : '');
            return v ? <div key={f.id} {...common}><Barcode value={v} heightMm={graphicMm * 0.72} maxWidthMm={width - 4} /></div> : null;
          }
          if (f.kind === 'qrcode') {
            const v = raw || (showPlaceholders ? 'printmrp' : '');
            return v ? <div key={f.id} {...common}><QR value={v} sizeMm={Math.min(graphicMm, width - 4)} /></div> : null;
          }
          const text = fieldDisplay(f, raw);
          if (!text && !showPlaceholders) return null;
          return (
            <div key={f.id} {...common} style={{ ...common.style, fontSize: f.fontSize ?? 10, fontWeight: f.bold ? 700 : 400 }}>
              {text || <span className="placeholder">{f.label || f.kind}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
});

/** Fit a label into a box of maxW × maxH CSS px. */
export function fitScale(widthMm: number, heightMm: number, maxW: number, maxH: number) {
  return Math.min(maxW / (widthMm * MM), maxH / (heightMm * MM), 4);
}
