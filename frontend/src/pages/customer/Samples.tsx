import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, MoreHorizontal, Pencil, Plus, Printer, Search, Tags, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { ago } from '../../lib/format';
import { SAMPLE_ROW } from '../../lib/fields';
import type { Sample } from '../../lib/types';
import { Page } from '../../components/Layout';
import { LabelPreview, fitScale } from '../../components/LabelPreview';
import { Alert, Button, Empty, ErrorState, PageHead, PageLoader, Progress, useConfirm, useLoad, useToast } from '../../components/ui';

export function SamplesPage() {
  const { customer } = useAuth();
  const { data, error, loading, reload, setData } = useLoad(() => api.samples.list());
  const [q, setQ] = useState('');
  const confirm = useConfirm();
  const toast = useToast();
  const list = useMemo(() => (data ?? []).filter((s) => s.name.toLowerCase().includes(q.toLowerCase())), [data, q]);
  const max = customer!.maxSamples;
  const atCap = (data?.length ?? 0) >= max;

  async function remove(s: Sample) {
    if (!(await confirm({ title: `Delete “${s.name}”?`, body: 'This design will be removed permanently. Past print history is kept.', confirmText: 'Delete', danger: true }))) return;
    try {
      await api.samples.remove(s.id);
      setData((l) => l?.filter((x) => x.id !== s.id) ?? null);
      toast.success('Design deleted');
    } catch (e) { toast.error(e); }
  }

  async function duplicate(s: Sample) {
    try {
      const copy = await api.samples.create({ name: `${s.name} (copy)`.slice(0, 120), description: s.description, width: s.width, height: s.height, fields: s.fields });
      setData((l) => (l ? [copy, ...l] : [copy]));
      toast.success('Design duplicated');
    } catch (e) { toast.error(e); }
  }

  if (loading && !data) return <PageLoader />;
  if (error) return <Page><ErrorState error={error} onRetry={reload} /></Page>;

  return (
    <Page>
      <PageHead
        title="Label designs"
        sub="Reusable layouts you fill with product data at print time."
        actions={atCap
          ? <Button variant="primary" disabled title="Design limit reached"><Plus size={16} /> New design</Button>
          : <Link to="/app/samples/new" className="btn primary"><Plus size={16} /> New design</Link>}
      />
      <div className="row wrap between" style={{ marginBottom: 16, gap: 16 }}>
        <div className="input-group" style={{ width: 300, maxWidth: '100%' }}>
          <Search size={15} /><input className="input" placeholder="Search designs…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="row small muted" style={{ gap: 10, minWidth: 220 }}>
          <span className="nowrap">{data!.length} of {max} designs used</span>
          <div className="grow"><Progress value={data!.length} max={max} /></div>
        </div>
      </div>
      {atCap && <div style={{ marginBottom: 16 }}><Alert tone="warn">You’ve used all {max} design slots. Delete one or ask your admin to raise your limit.</Alert></div>}

      {data!.length === 0 ? (
        <div className="card">
          <Empty icon={<Tags size={22} />} title="Create your first label design" action={<Link to="/app/samples/new" className="btn primary"><Plus size={16} /> New design</Link>}>
            Pick a size, add fields like product name, MRP and barcode, and you’re ready to print.
          </Empty>
        </div>
      ) : list.length === 0 ? (
        <div className="card"><Empty title="No matches">Nothing matches “{q}”.</Empty></div>
      ) : (
        <div className="grid g3">
          {list.map((s) => (
            <SampleCard key={s.id} s={s} to={`/app/samples/${s.id}`} actions={
              <>
                <Link to={`/app/print/${s.id}`} className="btn sm primary"><Printer size={14} /> Print</Link>
                <Menu items={[
                  { label: 'Edit', icon: <Pencil size={14} />, to: `/app/samples/${s.id}` },
                  { label: 'Duplicate', icon: <Copy size={14} />, onClick: () => duplicate(s), disabled: atCap },
                  { label: 'Delete', icon: <Trash2 size={14} />, onClick: () => remove(s), danger: true },
                ]} />
              </>
            } />
          ))}
        </div>
      )}
    </Page>
  );
}

export function SampleCard({ s, to, actions, meta }: { s: Sample; to: string; actions?: React.ReactNode; meta?: React.ReactNode }) {
  return (
    <div className="card">
      <Link to={to} className="sample-thumb" style={{ textDecoration: 'none' }}>
        <div className="label-shadow"><LabelPreview width={s.width} height={s.height} fields={s.fields} row={SAMPLE_ROW} scale={fitScale(s.width, s.height, 260, 130)} /></div>
      </Link>
      <div style={{ padding: 14 }} className="row between">
        <div className="grow">
          <Link to={to} className="strong truncate" style={{ textDecoration: 'none', display: 'block' }}>{s.name}</Link>
          <div className="tiny subtle truncate">{meta ?? <>{s.width}×{s.height} mm · {s.fields.length} fields · {ago(s.updatedAt)}</>}</div>
        </div>
        <div className="row" style={{ gap: 4 }}>{actions}</div>
      </div>
    </div>
  );
}

type MenuItem = { label: string; icon?: React.ReactNode; onClick?: () => void; to?: string; danger?: boolean; disabled?: boolean };
export function Menu({ items }: { items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ position: 'relative' }}>
      <Button size="sm" icon variant="ghost" onClick={() => setOpen((o) => !o)} aria-label="More"><MoreHorizontal size={16} /></Button>
      {open && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 50 }} onClick={() => setOpen(false)} />
          <div className="card" style={{ position: 'absolute', right: 0, top: 34, zIndex: 51, minWidth: 160, padding: 4, boxShadow: 'var(--shadow-lg)' }}>
            {items.map((i) => {
              const cls = `btn ghost sm block ${i.danger ? 'danger' : ''}`;
              const style = { justifyContent: 'flex-start' } as const;
              return i.to ? (
                <Link key={i.label} to={i.to} className={cls} style={style} onClick={() => setOpen(false)}>{i.icon}{i.label}</Link>
              ) : (
                <button key={i.label} className={cls} style={style} disabled={i.disabled} onClick={() => { setOpen(false); i.onClick?.(); }}>{i.icon}{i.label}</button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
