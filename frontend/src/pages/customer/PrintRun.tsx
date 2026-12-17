import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Check, ClipboardPaste, Download, FileSpreadsheet, Keyboard, Lock, Minus, Plus, Printer,
  Search, Tags, Trash2, Upload,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { num } from '../../lib/format';
import { downloadTemplate, parsePasted, parseSpreadsheet, type Sheet } from '../../lib/excel';
import { SAMPLE_ROW, normKey, usedColumns, type Row } from '../../lib/fields';
import { BUILTIN_PAPER_SIZES, resolvePaper, sheetLayout } from '../../lib/paper';
import type { PaperSize, Sample } from '../../lib/types';
import { Page } from '../../components/Layout';
import { LabelPreview, fitScale } from '../../components/LabelPreview';
import { PrintSheet } from '../../components/PrintSheet';
import { Alert, Badge, Button, Empty, Field, Modal, PageHead, PageLoader, Segmented, useLoad, useToast } from '../../components/ui';

type Step = 1 | 2 | 3 | 4;
const QTY_KEYS = ['qty', 'quantity', 'copies', 'count', 'labels', 'noofLabels', 'nooflabels'];
const MAX_LABELS = 100_000;

export function PrintRunPage() {
  const { sampleId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { customer, setCustomer } = useAuth();
  const active = customer?.subscriptionStatus === 'active';

  const { data: boot, loading } = useLoad(async () => {
    const [samples, settings, paperSizes] = await Promise.all([api.samples.list(), api.settings.get(), api.settings.paperSizes()]);
    return { samples, settings, paperSizes };
  });

  const [step, setStep] = useState<Step>(1);
  const [sample, setSample] = useState<Sample | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [qtyCol, setQtyCol] = useState<string>('');
  const [excluded, setExcluded] = useState<Set<number>>(new Set());
  const [copies, setCopies] = useState(1);
  const [paperName, setPaperName] = useState('');
  const [printing, setPrinting] = useState(false);
  const [askRecord, setAskRecord] = useState(false);
  const [recording, setRecording] = useState(false);

  // Preselect sample + defaults from settings
  useEffect(() => {
    if (!boot) return;
    setCopies(boot.settings.copies);
    setPaperName(boot.settings.paperSize);
    if (sampleId) {
      const s = boot.samples.find((x) => x.id === sampleId);
      if (s) { setSample(s); setStep(2); }
    }
  }, [boot, sampleId]);

  const columns = useMemo(() => (sample ? usedColumns(sample.fields) : []), [sample]);

  // Auto-map design columns → spreadsheet headers when data arrives
  useEffect(() => {
    if (!sheet || !sample) return;
    const m: Record<string, string> = {};
    for (const c of columns) {
      const hit = sheet.headers.find((h) => normKey(h) === normKey(c))
        ?? sheet.headers.find((h) => normKey(h).includes(normKey(c)) || normKey(c).includes(normKey(h)));
      m[c] = hit ?? '';
    }
    setMapping(m);
    setQtyCol(sheet.headers.find((h) => QTY_KEYS.includes(normKey(h))) ?? '');
    setExcluded(new Set());
  }, [sheet, sample, columns]);

  const included = useMemo(() => (sheet?.rows ?? []).map((r, i) => ({ r, i })).filter(({ i }) => !excluded.has(i)), [sheet, excluded]);
  const expanded = useMemo(() => {
    const out: Row[] = [];
    for (const { r } of included) {
      const q = qtyCol ? Math.max(0, Math.floor(Number(String(r[qtyCol]).replace(/,/g, '')) || 0)) : 1;
      for (let k = 0; k < q * copies && out.length < MAX_LABELS; k++) out.push(r);
    }
    return out;
  }, [included, qtyCol, copies]);

  const paper: PaperSize = resolvePaper(paperName, boot?.paperSizes ?? []);
  const unmapped = columns.filter((c) => !mapping[c]);

  function doPrint() {
    if (!sample) return;
    setPrinting(true);
    // Let the print DOM mount before opening the dialog.
    setTimeout(() => {
      window.print();
      setPrinting(false);
      setAskRecord(true);
    }, 400 + Math.min(4000, expanded.length * 4));
  }

  async function record() {
    if (!sample) return;
    setRecording(true);
    try {
      const r = await api.prints.record({ sampleId: sample.id, sampleName: sample.name, labelCount: expanded.length });
      setCustomer(r.user);
      toast.success(`Recorded ${num(expanded.length)} labels`);
      setAskRecord(false);
      navigate('/app/history');
    } catch (e) { toast.error(e); } finally { setRecording(false); }
  }

  if (loading || !boot) return <PageLoader />;

  const steps = ['Design', 'Data', 'Review', 'Print'];

  return (
    <Page>
      <PageHead title="Print labels" sub="Pick a design, add your product data, and print." />

      {!active && (
        <div style={{ marginBottom: 16 }}>
          <Alert tone="warn" title="Printing needs an active subscription" action={<Link to="/app/billing" className="btn sm primary">Choose a plan</Link>}>
            You can still preview everything below.
          </Alert>
        </div>
      )}

      <div className="steps" style={{ marginBottom: 20 }}>
        {steps.map((t, i) => {
          const n = (i + 1) as Step;
          const state = n === step ? 'on' : n < step ? 'done' : '';
          return (
            <div key={t} className="row" style={{ gap: 6 }}>
              {i > 0 && <span className="step-sep" />}
              <button type="button" className={`step ${state}`} onClick={() => n < step && setStep(n)}>
                <span className="n">{n < step ? <Check size={12} /> : n}</span>{t}
              </button>
            </div>
          );
        })}
      </div>

      {/* ---------- Step 1: design ---------- */}
      {step === 1 && (
        boot.samples.length === 0 ? (
          <div className="card"><Empty icon={<Tags size={22} />} title="You need a label design first" action={<Link to="/app/samples/new" className="btn primary"><Plus size={16} /> Create a design</Link>} /></div>
        ) : (
          <div className="grid g3">
            {boot.samples.map((s) => (
              <button key={s.id} type="button" className={`card hoverable`} style={{ padding: 0, textAlign: 'left', font: 'inherit', color: 'inherit', borderColor: sample?.id === s.id ? 'var(--text)' : undefined }}
                onClick={() => { setSample(s); setSheet(null); setStep(2); }}>
                <div className="sample-thumb"><div className="label-shadow"><LabelPreview width={s.width} height={s.height} fields={s.fields} row={SAMPLE_ROW} scale={fitScale(s.width, s.height, 240, 130)} /></div></div>
                <div style={{ padding: 14 }}>
                  <div className="strong">{s.name}</div>
                  <div className="tiny subtle">{s.width}×{s.height} mm · columns: {usedColumns(s.fields).join(', ') || 'none'}</div>
                </div>
              </button>
            ))}
          </div>
        )
      )}

      {/* ---------- Step 2: data ---------- */}
      {step === 2 && sample && (
        <DataStep sample={sample} columns={columns}
          onSheets={(list) => { setSheets(list); setSheet(list[0] ?? null); if (list[0]?.rows.length) setStep(3); else toast.error('No data rows found in that file.'); }}
          onBack={() => setStep(1)} />
      )}

      {/* ---------- Step 3: review ---------- */}
      {step === 3 && sample && sheet && (
        <div className="stack lg">
          <div className="grid g3">
            <div className="card span2">
              <div className="card-head">
                <div><h3>Your data</h3><p>{num(sheet.rows.length)} rows · {num(included.length)} selected</p></div>
                {sheets.length > 1 && (
                  <select className="select sm" style={{ width: 180 }} value={sheet.name} onChange={(e) => setSheet(sheets.find((s) => s.name === e.target.value)!)}>
                    {sheets.map((s) => <option key={s.name}>{s.name}</option>)}
                  </select>
                )}
              </div>
              <RowsTable sheet={sheet} excluded={excluded} setExcluded={setExcluded} qtyCol={qtyCol} />
            </div>
            <div className="stack">
              <div className="card">
                <div className="card-head"><div><h3>Match columns</h3><p>Design field → spreadsheet column</p></div></div>
                <div className="card-body stack">
                  {columns.length === 0 && <p className="small subtle">This design uses only fixed text.</p>}
                  {columns.map((c) => (
                    <Field key={c} label={<span className="row" style={{ gap: 6 }}><code>{c}</code>{!mapping[c] && <Badge tone="amber">Not matched</Badge>}</span>}>
                      <select className="select" value={mapping[c] ?? ''} onChange={(e) => setMapping({ ...mapping, [c]: e.target.value })}>
                        <option value="">— leave empty —</option>
                        {sheet.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                      </select>
                    </Field>
                  ))}
                  <hr className="hr" style={{ margin: '4px 0' }} />
                  <Field label="Quantity column" hint="Labels per row. Leave empty to print 1 per row.">
                    <select className="select" value={qtyCol} onChange={(e) => setQtyCol(e.target.value)}>
                      <option value="">— 1 label per row —</option>
                      {sheet.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </Field>
                </div>
              </div>
              <div className="card card-pad stack sm">
                <span className="label">Preview — first row</span>
                <div className="label-stage" style={{ minHeight: 160, padding: 20 }}>
                  <div className="label-shadow"><LabelPreview width={sample.width} height={sample.height} fields={sample.fields} row={included[0]?.r} mapping={mapping} scale={fitScale(sample.width, sample.height, 260, 160)} /></div>
                </div>
              </div>
            </div>
          </div>
          {unmapped.length > 0 && <Alert tone="warn">{unmapped.map((u) => <code key={u}>{u} </code>)} {unmapped.length === 1 ? 'is' : 'are'} not matched — {unmapped.length === 1 ? 'it' : 'they'} will print the fallback text or stay blank.</Alert>}
          <div className="row between">
            <Button onClick={() => setStep(2)}><ArrowLeft size={16} /> Back</Button>
            <Button variant="primary" disabled={!included.length} onClick={() => setStep(4)}>Continue <ArrowRight size={16} /></Button>
          </div>
        </div>
      )}

      {/* ---------- Step 4: print ---------- */}
      {step === 4 && sample && (
        <div className="grid g3">
          <div className="card span2">
            <div className="card-head"><div><h3>Print preview</h3><p>Showing the first {Math.min(expanded.length, 24)} of {num(expanded.length)} labels</p></div></div>
            <div className="card-body">
              <div className="preview-grid">
                {expanded.slice(0, 24).map((r, i) => (
                  <div key={i} className="preview-item">
                    <div className="label-shadow"><LabelPreview width={sample.width} height={sample.height} fields={sample.fields} row={r} mapping={mapping} scale={fitScale(sample.width, sample.height, 170, 120)} /></div>
                    <span className="tiny subtle">#{i + 1}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="stack">
            <div className="card card-pad stack">
              <h3>Print settings</h3>
              <Field label="Paper" hint={paper.isLabel ? 'Label roll — one label per page' : `Sheet — ${sheetLayout(paper, sample.width, sample.height).perPage} labels per page`}>
                <select className="select" value={paper.name} onChange={(e) => setPaperName(e.target.value)}>
                  <optgroup label="Built-in">{BUILTIN_PAPER_SIZES.map((p) => <option key={p.id} value={p.name}>{p.name} ({p.widthMm}×{p.heightMm})</option>)}</optgroup>
                  {boot.paperSizes.length > 0 && <optgroup label="Your sizes">{boot.paperSizes.map((p) => <option key={p.id} value={p.name}>{p.name} ({p.widthMm}×{p.heightMm})</option>)}</optgroup>}
                </select>
              </Field>
              {paper.isLabel && (paper.widthMm !== sample.width || paper.heightMm !== sample.height) && (
                <Alert tone="info">Pages will be sized to the design ({sample.width}×{sample.height} mm). Make sure your printer’s label stock matches.</Alert>
              )}
              <Field label="Copies of each label">
                <div className="row">
                  <Button icon onClick={() => setCopies(Math.max(1, copies - 1))}><Minus size={15} /></Button>
                  <input className="input center" style={{ width: 70 }} type="number" min={1} max={50} value={copies} onChange={(e) => setCopies(Math.min(50, Math.max(1, +e.target.value || 1)))} />
                  <Button icon onClick={() => setCopies(Math.min(50, copies + 1))}><Plus size={15} /></Button>
                </div>
              </Field>
              <div className="card" style={{ background: 'var(--surface-2)', padding: 14 }}>
                <div className="row between small"><span className="muted">Rows</span><span className="strong">{num(included.length)}</span></div>
                <div className="row between small"><span className="muted">Total labels</span><span className="strong">{num(expanded.length)}</span></div>
                {!paper.isLabel && <div className="row between small"><span className="muted">Pages</span><span className="strong">{num(Math.ceil(expanded.length / sheetLayout(paper, sample.width, sample.height).perPage))}</span></div>}
              </div>
              {expanded.length >= MAX_LABELS && <Alert tone="warn">Capped at {num(MAX_LABELS)} labels per run.</Alert>}
              {active ? (
                <Button variant="primary" size="lg" block onClick={doPrint} loading={printing} disabled={!expanded.length}><Printer size={17} /> Print {num(expanded.length)} labels</Button>
              ) : (
                <Link to="/app/billing" className="btn primary lg block"><Lock size={16} /> Activate plan to print</Link>
              )}
              <p className="tiny subtle">Tip: in the print dialog set margins to “None” and scale to 100%. For thermal printers, pick the matching label stock in the driver.</p>
            </div>
            <Button onClick={() => setStep(3)}><ArrowLeft size={16} /> Back to review</Button>
          </div>
        </div>
      )}

      {printing && sample && <PrintSheet width={sample.width} height={sample.height} fields={sample.fields} rows={expanded} mapping={mapping} paper={paper} />}

      <Modal open={askRecord} onClose={() => setAskRecord(false)} title="Did your labels print?"
        sub="We’ll add this run to your history and label count."
        footer={<>
          <Button onClick={() => setAskRecord(false)}>No, I cancelled</Button>
          <Button variant="primary" loading={recording} onClick={record}><Check size={16} /> Yes, record {num(expanded.length)} labels</Button>
        </>}>
        <p className="muted small">If something looked off, go back and adjust paper size or column matching, then print again.</p>
      </Modal>
    </Page>
  );
}

/* ---------------- Data step ---------------- */
function DataStep({ sample, columns, onSheets, onBack }: { sample: Sample; columns: string[]; onSheets: (s: Sheet[]) => void; onBack: () => void }) {
  const toast = useToast();
  const [mode, setMode] = useState<'file' | 'paste' | 'manual'>('file');
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pasted, setPasted] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const [manual, setManual] = useState<Row[]>([{ ...Object.fromEntries(columns.map((c) => [c, ''])), qty: '1' }]);

  async function handleFile(f?: File | null) {
    if (!f) return;
    setBusy(true);
    try { onSheets(await parseSpreadsheet(f)); }
    catch { toast.error('Could not read that file. Use .xlsx, .xls or .csv.'); }
    finally { setBusy(false); }
  }

  return (
    <div className="grid g3">
      <div className="card span2">
        <div className="card-head">
          <Segmented value={mode} onChange={setMode} options={[
            { value: 'file', label: <><Upload size={14} /> Upload file</> },
            { value: 'paste', label: <><ClipboardPaste size={14} /> Paste</> },
            { value: 'manual', label: <><Keyboard size={14} /> Type in</> },
          ]} />
        </div>
        <div className="card-body">
          {mode === 'file' && (
            <div
              className={`dropzone ${over ? 'over' : ''}`}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); void handleFile(e.dataTransfer.files[0]); }}
            >
              <input ref={fileRef} type="file" hidden accept=".xlsx,.xls,.csv" onChange={(e) => void handleFile(e.target.files?.[0])} />
              <div className="empty-icon">{busy ? <span className="spinner" /> : <FileSpreadsheet size={22} />}</div>
              <h3>Drop your spreadsheet here</h3>
              <p className="muted small" style={{ marginTop: 4 }}>or click to browse · .xlsx, .xls, .csv · first row must be headers</p>
            </div>
          )}
          {mode === 'paste' && (
            <div className="stack">
              <textarea className="textarea mono" rows={10} placeholder={`${[...columns, 'qty'].join('\t')}\n…paste rows copied from Excel or Google Sheets`} value={pasted} onChange={(e) => setPasted(e.target.value)} />
              <div className="row between">
                <span className="tiny subtle">Tab- or comma-separated. First line = headers.</span>
                <Button variant="primary" disabled={!pasted.trim()} onClick={() => onSheets([parsePasted(pasted)])}>Use this data <ArrowRight size={16} /></Button>
              </div>
            </div>
          )}
          {mode === 'manual' && (
            <div className="stack">
              <div className="table-wrap">
                <table className="table compact">
                  <thead><tr>{columns.map((c) => <th key={c}>{c}</th>)}<th style={{ width: 80 }}>qty</th><th /></tr></thead>
                  <tbody>
                    {manual.map((r, i) => (
                      <tr key={i}>
                        {[...columns, 'qty'].map((c) => (
                          <td key={c}><input className="input sm" value={r[c] ?? ''} type={c === 'qty' ? 'number' : 'text'} min={1}
                            onChange={(e) => setManual(manual.map((x, j) => (j === i ? { ...x, [c]: e.target.value } : x)))} /></td>
                        ))}
                        <td><Button size="sm" icon variant="ghost" disabled={manual.length === 1} onClick={() => setManual(manual.filter((_, j) => j !== i))}><Trash2 size={14} /></Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="row between">
                <Button size="sm" onClick={() => setManual([...manual, { ...Object.fromEntries(columns.map((c) => [c, ''])), qty: '1' }])}><Plus size={14} /> Add row</Button>
                <Button variant="primary" onClick={() => onSheets([{ name: 'Manual', headers: [...columns, 'qty'], rows: manual }])}>Continue <ArrowRight size={16} /></Button>
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="stack">
        <div className="card card-pad stack">
          <h3>{sample.name}</h3>
          <div className="label-stage" style={{ minHeight: 150, padding: 20 }}>
            <div className="label-shadow"><LabelPreview width={sample.width} height={sample.height} fields={sample.fields} row={SAMPLE_ROW} scale={fitScale(sample.width, sample.height, 250, 140)} /></div>
          </div>
          <div className="small">
            <div className="label" style={{ marginBottom: 6 }}>Columns this design reads</div>
            <div className="row wrap" style={{ gap: 6 }}>
              {columns.map((c) => <Badge key={c} tone="outline">{c}</Badge>)}
              <Badge tone="outline">qty (optional)</Badge>
            </div>
          </div>
          <Button onClick={() => downloadTemplate(columns, sample.name, SAMPLE_ROW)}><Download size={16} /> Download Excel template</Button>
        </div>
        <Button onClick={onBack}><ArrowLeft size={16} /> Choose another design</Button>
      </div>
    </div>
  );
}

/* ---------------- Rows table ---------------- */
function RowsTable({ sheet, excluded, setExcluded, qtyCol }: { sheet: Sheet; excluded: Set<number>; setExcluded: (s: Set<number>) => void; qtyCol: string }) {
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(100);
  const rows = useMemo(() => sheet.rows.map((r, i) => ({ r, i })).filter(({ r }) => !q || Object.values(r).some((v) => v.toLowerCase().includes(q.toLowerCase()))), [sheet, q]);
  const allOn = rows.every(({ i }) => !excluded.has(i));
  const toggleAll = () => {
    const s = new Set(excluded);
    rows.forEach(({ i }) => (allOn ? s.add(i) : s.delete(i)));
    setExcluded(s);
  };
  return (
    <div>
      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
        <div className="input-group" style={{ maxWidth: 280 }}><Search size={15} /><input className="input sm" style={{ paddingLeft: 32 }} placeholder="Search rows…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>
      <div className="table-wrap" style={{ maxHeight: 460, overflowY: 'auto' }}>
        <table className="table compact">
          <thead style={{ position: 'sticky', top: 0 }}><tr>
            <th style={{ width: 36 }}><input type="checkbox" checked={allOn} onChange={toggleAll} /></th>
            <th style={{ width: 40 }}>#</th>
            {sheet.headers.map((h) => <th key={h}>{h}{h === qtyCol && <Badge tone="blue">qty</Badge>}</th>)}
          </tr></thead>
          <tbody>
            {rows.slice(0, limit).map(({ r, i }) => (
              <tr key={i} style={{ opacity: excluded.has(i) ? 0.45 : 1 }}>
                <td><input type="checkbox" checked={!excluded.has(i)} onChange={() => { const s = new Set(excluded); s.has(i) ? s.delete(i) : s.add(i); setExcluded(s); }} /></td>
                <td className="subtle tiny">{i + 2}</td>
                {sheet.headers.map((h) => <td key={h} className="small truncate" style={{ maxWidth: 220 }}>{r[h]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > limit && <div className="center" style={{ padding: 12 }}><Button size="sm" onClick={() => setLimit(limit + 200)}>Show more ({num(rows.length - limit)} hidden)</Button></div>}
    </div>
  );
}

