import type { ReactNode } from 'react';
import { Barcode, FileSpreadsheet, Printer, ShieldCheck } from 'lucide-react';
import { LabelPreview } from '../../components/LabelPreview';
import { DEFAULT_FIELDS, SAMPLE_ROW } from '../../lib/fields';

const demoFields = DEFAULT_FIELDS().map((f) => (f.kind === 'text' ? { ...f, staticValue: 'HIMALAYAN FOODS' } : f));

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <section className="auth-art">
        <div className="row" style={{ gap: 10, fontWeight: 700, fontSize: 16, position: 'relative', zIndex: 1 }}>
          <span className="brand-mark"><Printer size={16} /></span> PrintMRP
        </div>
        <div style={{ position: 'relative', zIndex: 1 }}>
          <h1>Design once. Print thousands of MRP labels in minutes.</h1>
          <p>Build a label layout, drop in your product spreadsheet, and print perfectly sized stickers on any thermal or sheet printer.</p>
          <div className="stack" style={{ marginTop: 28 }}>
            <div className="auth-feature"><FileSpreadsheet size={18} /> Excel &amp; CSV bulk printing</div>
            <div className="auth-feature"><Barcode size={18} /> Barcodes, QR codes, prices &amp; dates</div>
            <div className="auth-feature"><ShieldCheck size={18} /> Pay with Khalti or eSewa</div>
          </div>
          <div className="auth-labels">
            <div className="label-shadow" style={{ transform: 'rotate(-3deg)' }}>
              <LabelPreview width={50} height={30} fields={demoFields} row={SAMPLE_ROW} scale={1.5} />
            </div>
            <div className="label-shadow" style={{ transform: 'rotate(2deg) translateY(18px)' }}>
              <LabelPreview width={50} height={30} fields={demoFields} row={{ ...SAMPLE_ROW, product: 'Mustard Oil 1L', mrp: '410', barcode: '8901030865278' }} scale={1.5} />
            </div>
          </div>
        </div>
        <div className="small" style={{ color: '#71717a', position: 'relative', zIndex: 1 }}>© {new Date().getFullYear()} PrintMRP · vijji.ai</div>
      </section>
      <section className="auth-form-wrap">
        <div className="auth-form">
          <div className="row mobile-only" style={{ gap: 10, fontWeight: 700, fontSize: 16, marginBottom: 28 }}>
            <span className="brand-mark"><Printer size={16} /></span> PrintMRP
          </div>
          {children}
        </div>
      </section>
    </div>
  );
}
