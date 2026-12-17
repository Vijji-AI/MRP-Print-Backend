import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ImageUp, Plus, Search, Sparkles, Tags, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { ago } from '../../lib/format';
import { Page } from '../../components/Layout';
import { SampleCard } from '../customer/Samples';
import { AI_DRAFT_KEY } from '../SampleEditor';
import { Alert, Button, Empty, ErrorState, Field, Modal, PageHead, PageLoader, useConfirm, useLoad, useToast } from '../../components/ui';

export function AdminSamplesPage() {
  const { data, error, loading, reload } = useLoad(async () => {
    const [samples, customers] = await Promise.all([api.samples.list(), api.admin.customers()]);
    return { samples, customers };
  });
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [cust, setCust] = useState(params.get('customerId') ?? '');
  const toast = useToast();
  const confirm = useConfirm();

  const byId = useMemo(() => new Map((data?.customers ?? []).map((c) => [c.id, c])), [data]);
  const list = useMemo(() => (data?.samples ?? []).filter((s) => (!cust || s.customerId === cust)
    && (s.name.toLowerCase().includes(q.toLowerCase()) || byId.get(s.customerId)?.name.toLowerCase().includes(q.toLowerCase()))), [data, q, cust, byId]);

  if (loading && !data) return <PageLoader />;
  if (error) return <Page><ErrorState error={error} onRetry={reload} /></Page>;

  async function del(id: string, name: string) {
    if (!(await confirm({ title: `Delete “${name}”?`, confirmText: 'Delete', danger: true }))) return;
    try { await api.samples.remove(id); toast.success('Deleted'); await reload(); } catch (e) { toast.error(e); }
  }

  return (
    <Page>
      <PageHead title="Label designs" sub="All customers’ designs. Create on someone’s behalf or generate one from a photo."
        actions={<>
          <Button onClick={() => setParams({ ai: '1' })}><Sparkles size={16} /> From photo (AI)</Button>
          <Link to={`/admin/samples/new${cust ? `?customerId=${cust}` : ''}`} className="btn primary"><Plus size={16} /> New design</Link>
        </>} />
      <div className="row wrap" style={{ marginBottom: 16, gap: 10 }}>
        <div className="input-group" style={{ width: 280, maxWidth: '100%' }}><Search size={15} /><input className="input" placeholder="Design or customer…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="select" style={{ width: 240 }} value={cust} onChange={(e) => setCust(e.target.value)}>
          <option value="">All customers</option>
          {data!.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <span className="small subtle">{list.length} designs</span>
      </div>
      {list.length === 0 ? <div className="card"><Empty icon={<Tags size={22} />} title="No designs found" /></div> : (
        <div className="grid g3">
          {list.map((s) => (
            <SampleCard key={s.id} s={s} to={`/admin/samples/${s.id}`}
              meta={<><Link to={`/admin/customers/${s.customerId}`} style={{ textDecoration: 'none' }}>{byId.get(s.customerId)?.name ?? 'Unknown'}</Link> · {s.width}×{s.height} mm · {ago(s.updatedAt)}</>}
              actions={<Button size="sm" icon variant="ghost" onClick={() => del(s.id, s.name)}><Trash2 size={14} /></Button>} />
          ))}
        </div>
      )}
      <AIGenerateModal open={params.get('ai') === '1'} onClose={() => setParams({})} customers={data!.customers.map((c) => ({ id: c.id, name: c.name }))} defaultCustomer={cust} />
    </Page>
  );
}

function AIGenerateModal({ open, onClose, customers, defaultCustomer }: { open: boolean; onClose: () => void; customers: { id: string; name: string }[]; defaultCustomer: string }) {
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [cid, setCid] = useState(defaultCustomer);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const ref = useRef<HTMLInputElement>(null);

  function pick(f?: File | null) {
    if (!f) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) { setErr('Use a PNG, JPG or WebP image.'); return; }
    setErr('');
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function generate() {
    if (!file) return;
    setBusy(true); setErr('');
    try {
      const { base64, mime } = await downscale(file, 1600);
      const draft = await api.admin.generateFromImage(base64, mime);
      sessionStorage.setItem(AI_DRAFT_KEY, JSON.stringify(draft));
      navigate(`/admin/samples/new?ai=1${cid ? `&customerId=${cid}` : ''}`);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={onClose} title="Generate a design from a photo" sub="Upload a picture of an existing label. AI drafts the layout; you review it in the editor."
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={!file} onClick={generate}><Sparkles size={16} /> Generate draft</Button></>}>
      <div className="stack">
        {err && <Alert tone="danger">{err}</Alert>}
        <div className="dropzone" onClick={() => ref.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}
          style={preview ? { padding: 12 } : undefined}>
          <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => pick(e.target.files?.[0])} />
          {preview ? <img src={preview} alt="" style={{ maxWidth: '100%', maxHeight: 240, borderRadius: 8 }} /> : (
            <><div className="empty-icon"><ImageUp size={22} /></div><h3>Drop a label photo</h3><p className="small muted">PNG, JPG or WebP · well-lit, straight-on works best</p></>
          )}
        </div>
        <Field label="Assign to customer" hint="You can change this in the editor before saving.">
          <select className="select" value={cid} onChange={(e) => setCid(e.target.value)}>
            <option value="">Choose later…</option>
            {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <p className="tiny subtle">Requires OPENAI_API_KEY on the backend (any OpenAI-compatible vision model).</p>
      </div>
    </Modal>
  );
}

/** Downscale large photos client-side to keep the request small and fast. */
async function downscale(file: File, maxSide: number): Promise<{ base64: string; mime: string }> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * s);
  canvas.height = Math.round(bmp.height * s);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL('image/jpeg', 0.88);
  return { base64: url.split(',')[1]!, mime: 'image/jpeg' };
}
