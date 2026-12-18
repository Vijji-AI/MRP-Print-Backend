import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, Barcode, Bold, Calendar, ChevronLeft, Copy,
  GripVertical, Hash, IndianRupee, Minus, Package, Plus, Printer, QrCode, Save, Trash2, Type, Variable,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Customer, FieldKind, Sample, SampleField } from '../lib/types';
import { FIELD_KINDS, SAMPLE_ROW, DEFAULT_FIELDS, kindMeta, newField, usedColumns, type Row } from '../lib/fields';
import { LABEL_PRESETS } from '../lib/paper';
import { uid } from '../lib/format';
import { Page } from '../components/Layout';
import { LabelPreview, MM, fitScale } from '../components/LabelPreview';
import { Alert, Button, ErrorState, Field, PageLoader, Segmented, useToast } from '../components/ui';

export const KIND_ICON: Record<FieldKind, JSX.Element> = {
  product: <Package size={15} />, mrp: <IndianRupee size={15} />, sku: <Hash size={15} />, date: <Calendar size={15} />,
  barcode: <Barcode size={15} />, qrcode: <QrCode size={15} />, text: <Type size={15} />, custom: <Variable size={15} />,
};

export const AI_DRAFT_KEY = 'pm_ai_draft';

interface Draft { name: string; description: string; width: number; height: number; fields: SampleField[] }

export function SampleEditorPage({ admin }: { admin?: boolean }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { customer, setCustomer } = useAuth();
  const base = admin ? '/admin/samples' : '/app/samples';

  const [loading, setLoading] = useState(!!id);
  const [loadError, setLoadError] = useState('');
  const [ownerId, setOwnerId] = useState<string | null>(params.get('customerId'));
  const [owner, setOwner] = useState<Customer | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [draft, setDraft] = useState<Draft>(() => {
    if (!id && params.get('ai') === '1') {
      const raw = sessionStorage.getItem(AI_DRAFT_KEY);
      if (raw) {
        try {
          const d = JSON.parse(raw);
          return { name: d.name ?? 'AI draft', description: d.description ?? '', width: d.width, height: d.height, fields: d.fields.map((f: SampleField) => ({ ...f, id: uid() })) };
        } catch { /* fall through */ }
      }
    }
    return { name: '', description: '', width: 50, height: 30, fields: DEFAULT_FIELDS() };
  });
  const [saved, setSaved] = useState<string>('');
  const [selected, setSelected] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number | 'fit'>('fit');
  const [mode, setMode] = useState<'data' | 'blank'>('data');
  const [previewRow, setPreviewRow] = useState<Row>(SAMPLE_ROW);
  const [busy, setBusy] = useState(false);
  const [samplesCount, setSamplesCount] = useState<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageW, setStageW] = useState(600);

  // Load existing sample
  useEffect(() => {
    if (!id) { setSaved(''); return; }
    api.samples.get(id).then((s: Sample) => {
      const d = { name: s.name, description: s.description ?? '', width: s.width, height: s.height, fields: s.fields };
      setDraft(d);
      setSaved(JSON.stringify(d));
      setOwnerId(s.customerId);
    }).catch((e) => setLoadError(e.message)).finally(() => setLoading(false));
  }, [id]);

  // Owner context for admin; sample cap for customer
  useEffect(() => {
    if (admin) api.admin.customers().then(setCustomers).catch(() => undefined);
    else if (!id) api.samples.list().then((l) => setSamplesCount(l.length)).catch(() => undefined);
  }, [admin, id]);
  useEffect(() => { setOwner(customers.find((c) => c.id === ownerId) ?? null); }, [customers, ownerId]);

  // Stage width for fit-zoom
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setStageW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [loading]);

  const dirty = JSON.stringify(draft) !== saved;
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const sel = draft.fields.find((f) => f.id === selected) ?? null;
  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const updateField = (fid: string, patch: Partial<SampleField>) =>
    setDraft((d) => ({ ...d, fields: d.fields.map((f) => (f.id === fid ? { ...f, ...patch } : f)) }));
  const move = (fid: string, dir: -1 | 1) => setDraft((d) => {
    const i = d.fields.findIndex((f) => f.id === fid);
    const j = i + dir;
    if (j < 0 || j >= d.fields.length) return d;
    const arr = [...d.fields];
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
    return { ...d, fields: arr };
  });
  const addField = (k: FieldKind) => {
    const f = newField(k);
    setDraft((d) => ({ ...d, fields: [...d.fields, f] }));
    setSelected(f.id);
  };
  const removeField = (fid: string) => {
    setDraft((d) => ({ ...d, fields: d.fields.filter((f) => f.id !== fid) }));
    if (selected === fid) setSelected(null);
  };
  const duplicate = (fid: string) => {
    const src = draft.fields.find((f) => f.id === fid);
    if (!src) return;
    const copy = { ...src, id: uid() };
    setDraft((d) => {
      const arr = [...d.fields];
      arr.splice(arr.findIndex((f) => f.id === fid) + 1, 0, copy);
      return { ...d, fields: arr };
    });
    setSelected(copy.id);
  };

  // Drag-and-drop reorder
  const dragId = useRef<string | null>(null);
  const onDrop = (targetId: string) => {
    const src = dragId.current;
    dragId.current = null;
    if (!src || src === targetId) return;
    setDraft((d) => {
      const arr = d.fields.filter((f) => f.id !== src);
      const ti = arr.findIndex((f) => f.id === targetId);
      arr.splice(ti, 0, d.fields.find((f) => f.id === src)!);
      return { ...d, fields: arr };
    });
  };

  const save = useCallback(async (thenPrint = false) => {
    if (!draft.name.trim()) { toast.error('Give the design a name first.'); return; }
    if (draft.fields.length === 0) { toast.error('Add at least one field.'); return; }
    if (draft.width < 10 || draft.height < 10) { toast.error('Label size must be at least 10 × 10 mm.'); return; }
    if (admin && !id && !ownerId) { toast.error('Choose which customer this design belongs to.'); return; }
    setBusy(true);
    try {
      const body = { name: draft.name.trim(), description: draft.description.trim() || null, width: draft.width, height: draft.height, fields: draft.fields };
      const s = id ? await api.samples.update(id, body) : await api.samples.create(body, admin ? ownerId! : undefined);
      setSaved(JSON.stringify(draft));
      sessionStorage.removeItem(AI_DRAFT_KEY);
      toast.success(id ? 'Design saved' : 'Design created');
      if (thenPrint) navigate(`/app/print/${s.id}`);
      else if (!id) navigate(`${base}/${s.id}`, { replace: true });
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  }, [draft, id, admin, ownerId, base, navigate, toast]);

  // Ctrl/Cmd+S
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void save(); }
      if (e.key === 'Delete' && selected && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)) removeField(selected);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Keep the customer's cached profile fresh (not strictly needed, cheap)
  useEffect(() => { if (customer && !admin) void api.auth.me().then((m) => setCustomer(m.user as Customer)).catch(() => undefined); }, []); // eslint-disable-line

  const columns = useMemo(() => usedColumns(draft.fields), [draft.fields]);
  const scale = zoom === 'fit' ? fitScale(Math.max(10, draft.width), Math.max(10, draft.height), Math.max(200, stageW - 100), 380) : zoom;
  const atCap = !admin && !id && customer && samplesCount !== null && samplesCount >= customer.maxSamples;
  const ownerAtCap = admin && !id && owner && customers.length > 0; // checked server-side; shown as hint below

  if (loading) return <PageLoader />;
  if (loadError) return <Page><ErrorState error={loadError} /></Page>;

  return (
    <Page wide>
      <div className="crumbs"><Link to={base}><ChevronLeft size={14} style={{ verticalAlign: -2 }} /> Label designs</Link></div>
      <div className="page-head">
        <div className="grow" style={{ maxWidth: 520 }}>
          <input
            className="input"
            style={{ fontSize: 20, fontWeight: 650, height: 44, border: '1px solid transparent', background: 'transparent', paddingLeft: 6, marginLeft: -6 }}
            placeholder="Untitled design"
            value={draft.name}
            onChange={(e) => update({ name: e.target.value })}
            aria-label="Design name"
          />
          <p className="small subtle" style={{ marginTop: 2 }}>
            {draft.width} × {draft.height} mm · {draft.fields.length} fields
            {dirty ? <span style={{ color: 'var(--warn)' }}> · Unsaved changes</span> : id ? ' · All changes saved' : ''}
          </p>
        </div>
        <div className="page-actions">
          {!admin && id && <Button onClick={() => save(true)} disabled={busy}><Printer size={16} /> Save &amp; print</Button>}
          <Button variant="primary" onClick={() => save()} loading={busy} disabled={!!atCap}><Save size={16} /> {id ? 'Save' : 'Create design'}</Button>
        </div>
      </div>

      {atCap && (
        <div style={{ marginBottom: 16 }}>
          <Alert tone="warn" title={`You've reached your design limit (${samplesCount}/${customer!.maxSamples}).`}>
            Delete an existing design or contact your admin to raise the limit.
          </Alert>
        </div>
      )}
      {params.get('ai') === '1' && !id && (
        <div style={{ marginBottom: 16 }}>
          <Alert tone="info" title="AI-generated draft">Review the fields and sizes below — the model estimates dimensions from the photo. Save when it looks right.</Alert>
        </div>
      )}

      <div className="editor">
        {/* -------- Left: setup + fields -------- */}
        <div className="stack">
          {admin && (
            <div className="card card-pad stack">
              <Field label="Customer" hint={ownerAtCap ? `${owner!.name} can have up to ${owner!.maxSamples} designs.` : undefined}>
                <select className="select" value={ownerId ?? ''} disabled={!!id} onChange={(e) => setOwnerId(e.target.value || null)}>
                  <option value="">Select customer…</option>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.email}</option>)}
                </select>
              </Field>
            </div>
          )}

          <div className="card card-pad stack">
            <h3>Label size</h3>
            <div className="row wrap" style={{ gap: 6 }}>
              {LABEL_PRESETS.map((p) => (
                <button key={p.name} type="button" className={`btn sm ${draft.width === p.w && draft.height === p.h ? 'primary' : ''}`} onClick={() => update({ width: p.w, height: p.h })}>{p.name}</button>
              ))}
            </div>
            <div className="grid g2" style={{ gap: 10 }}>
              <Field label="Width">
                <div className="input-group"><input className="input has-suffix" type="number" min={10} max={500} value={draft.width || ''} onChange={(e) => update({ width: Math.min(500, Math.max(0, Math.round(+e.target.value) || 0)) })} onBlur={() => update({ width: clamp(draft.width, 10, 500) })} /><span className="suffix">mm</span></div>
              </Field>
              <Field label="Height">
                <div className="input-group"><input className="input has-suffix" type="number" min={10} max={500} value={draft.height || ''} onChange={(e) => update({ height: Math.min(500, Math.max(0, Math.round(+e.target.value) || 0)) })} onBlur={() => update({ height: clamp(draft.height, 10, 500) })} /><span className="suffix">mm</span></div>
              </Field>
            </div>
            <Field label="Description" hint="Optional — e.g. which product line uses it">
              <input className="input" value={draft.description} maxLength={400} onChange={(e) => update({ description: e.target.value })} />
            </Field>
          </div>

          <div className="card card-pad stack">
            <h3>Add a field</h3>
            <div className="palette-grid">
              {FIELD_KINDS.map((k) => (
                <button key={k.kind} type="button" className="kind-btn" onClick={() => addField(k.kind)} title={k.hint}>
                  {KIND_ICON[k.kind]} {k.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* -------- Center: canvas -------- */}
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <Segmented size="sm" value={mode} onChange={setMode} options={[{ value: 'data', label: 'Sample data' }, { value: 'blank', label: 'Field names' }]} />
              <div className="row" style={{ gap: 4 }}>
                <Button size="sm" icon variant="ghost" onClick={() => setZoom(Math.max(0.5, +(scale - 0.25).toFixed(2)))} aria-label="Zoom out"><Minus size={15} /></Button>
                <button className="btn sm ghost mono" style={{ minWidth: 58 }} onClick={() => setZoom('fit')} title="Fit to screen">{Math.round(scale * 100)}%</button>
                <Button size="sm" icon variant="ghost" onClick={() => setZoom(Math.min(4, +(scale + 0.25).toFixed(2)))} aria-label="Zoom in"><Plus size={15} /></Button>
              </div>
            </div>
            <div ref={stageRef} className="label-stage" style={{ borderRadius: '0 0 var(--radius-lg) var(--radius-lg)' }} onClick={() => setSelected(null)}>
              <div style={{ position: 'relative' }}>
                <span className="dim-x" style={{ top: -20, left: 0, right: 0, textAlign: 'center' }}>{draft.width} mm</span>
                <span className="dim-y" style={{ left: -12, top: '50%', transform: 'translate(-100%, -50%)' }}>{draft.height} mm</span>
                <div className="label-shadow">
                  <LabelPreview
                    width={Math.max(10, draft.width)} height={Math.max(10, draft.height)} fields={draft.fields} scale={scale}
                    row={mode === 'data' ? previewRow : undefined} showPlaceholders
                    selectedId={selected} onSelect={setSelected}
                  />
                </div>
              </div>
              <span className="subtle tiny" style={{ position: 'absolute', bottom: 10, left: 14 }}>
                Actual size ≈ {(draft.width * MM).toFixed(0)}×{(draft.height * MM).toFixed(0)} px · click a field to edit
              </span>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><div><h3>Fields</h3><p>Top to bottom, as printed. Drag to reorder.</p></div></div>
            <div className="card-body stack sm">
              {draft.fields.length === 0 && <p className="subtle small center">No fields yet — add one from the left.</p>}
              {draft.fields.map((f, i) => (
                <div
                  key={f.id}
                  className={`field-item ${selected === f.id ? 'on' : ''}`}
                  draggable
                  onDragStart={() => { dragId.current = f.id; }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => onDrop(f.id)}
                  onClick={() => setSelected(f.id)}
                >
                  <GripVertical size={15} className="grip" />
                  <span className="kind-icon">{KIND_ICON[f.kind]}</span>
                  <div className="grow">
                    <div className="strong small truncate">{f.label || kindMeta(f.kind).name}</div>
                    <div className="tiny subtle truncate">
                      {kindMeta(f.kind).name}
                      {f.columnKey ? <> · column <code>{f.columnKey}</code></> : f.staticValue ? <> · “{f.staticValue}”</> : null}
                    </div>
                  </div>
                  <div className="row" style={{ gap: 0 }} onClick={(e) => e.stopPropagation()}>
                    <Button size="sm" icon variant="ghost" disabled={i === 0} onClick={() => move(f.id, -1)} aria-label="Move up"><ArrowUp size={14} /></Button>
                    <Button size="sm" icon variant="ghost" disabled={i === draft.fields.length - 1} onClick={() => move(f.id, 1)} aria-label="Move down"><ArrowDown size={14} /></Button>
                    <Button size="sm" icon variant="ghost" onClick={() => removeField(f.id)} aria-label="Delete"><Trash2 size={14} /></Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* -------- Right: properties + preview data -------- */}
        <div className="stack editor-props">
          <div className="card">
            <div className="card-head"><h3>{sel ? 'Field properties' : 'Properties'}</h3>
              {sel && <div className="row" style={{ gap: 2 }}>
                <Button size="sm" icon variant="ghost" onClick={() => duplicate(sel.id)} title="Duplicate"><Copy size={14} /></Button>
                <Button size="sm" icon variant="ghost" onClick={() => removeField(sel.id)} title="Delete"><Trash2 size={14} /></Button>
              </div>}
            </div>
            <div className="card-body">
              {!sel ? (
                <p className="subtle small">Select a field on the label or in the list to edit its content and style.</p>
              ) : (
                <FieldProps f={sel} onChange={(p) => updateField(sel.id, p)} />
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-head"><div><h3>Preview data</h3><p>Test values for spreadsheet columns.</p></div></div>
            <div className="card-body stack sm">
              {columns.length === 0 && <p className="subtle small">This design only uses static text.</p>}
              {columns.map((c) => (
                <div key={c} className="row">
                  <code className="small" style={{ width: 80, flexShrink: 0 }} title={c}>{c}</code>
                  <input className="input sm" value={previewRow[c] ?? ''} onChange={(e) => setPreviewRow({ ...previewRow, [c]: e.target.value })} />
                </div>
              ))}
              {columns.length > 0 && <p className="tiny subtle" style={{ marginTop: 6 }}>When printing, your spreadsheet needs a column for each of these (names are matched loosely; you can remap them).</p>}
            </div>
          </div>
        </div>
      </div>
    </Page>
  );
}

function FieldProps({ f, onChange }: { f: SampleField; onChange: (p: Partial<SampleField>) => void }) {
  const graphic = f.kind === 'barcode' || f.kind === 'qrcode';
  const source: 'column' | 'static' = f.columnKey !== undefined ? 'column' : 'static';
  return (
    <div className="stack">
      <Field label="Type">
        <select className="select" value={f.kind} onChange={(e) => onChange({ kind: e.target.value as FieldKind })}>
          {FIELD_KINDS.map((k) => <option key={k.kind} value={k.kind}>{k.name}</option>)}
        </select>
      </Field>
      <Field label="Label" hint={f.kind === 'mrp' ? 'Printed before the price, e.g. “MRP”' : f.kind === 'sku' || f.kind === 'date' || f.kind === 'custom' ? 'Printed as “Label: value”' : 'Shown in the editor only'}>
        <input className="input" value={f.label} maxLength={80} onChange={(e) => onChange({ label: e.target.value })} />
      </Field>
      <Field label="Content comes from">
        <Segmented
          value={source}
          onChange={(v) => onChange(v === 'column' ? { columnKey: f.columnKey ?? (f.label.toLowerCase().replace(/\W+/g, '') || 'column'), staticValue: undefined } : { columnKey: undefined, staticValue: f.staticValue ?? '' })}
          options={[{ value: 'column', label: 'Spreadsheet column' }, { value: 'static', label: 'Fixed text' }]}
        />
      </Field>
      {source === 'column' ? (
        <Field label="Column name" hint="Matches your Excel header (case & spaces ignored)">
          <input className="input mono" value={f.columnKey ?? ''} maxLength={40} onChange={(e) => onChange({ columnKey: e.target.value })} />
        </Field>
      ) : (
        <Field label={graphic ? 'Encoded value' : 'Text'}>
          <input className="input" value={f.staticValue ?? ''} maxLength={200} onChange={(e) => onChange({ staticValue: e.target.value })} />
        </Field>
      )}
      {source === 'column' && !graphic && (
        <Field label="Fallback text" hint="Used when the cell is empty">
          <input className="input" value={f.staticValue ?? ''} maxLength={200} onChange={(e) => onChange({ staticValue: e.target.value || undefined })} />
        </Field>
      )}
      {!graphic && (
        <Field label="Font size">
          <div className="row">
            <input type="range" min={6} max={48} value={f.fontSize ?? 10} onChange={(e) => onChange({ fontSize: +e.target.value })} className="grow" />
            <span className="mono small" style={{ width: 38, textAlign: 'right' }}>{f.fontSize ?? 10}px</span>
          </div>
        </Field>
      )}
      <div className="row between">
        <Segmented
          value={f.align ?? 'center'}
          onChange={(v) => onChange({ align: v })}
          options={[
            { value: 'left', label: <AlignLeft size={15} /> },
            { value: 'center', label: <AlignCenter size={15} /> },
            { value: 'right', label: <AlignRight size={15} /> },
          ]}
        />
        {!graphic && (
          <button type="button" className={`btn sm ${f.bold ? 'primary' : ''}`} onClick={() => onChange({ bold: !f.bold })} aria-pressed={!!f.bold}>
            <Bold size={14} /> Bold
          </button>
        )}
      </div>
    </div>
  );
}

const clamp = (n: number, lo: number, hi: number) => (Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : lo);
