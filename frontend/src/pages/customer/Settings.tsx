import { useEffect, useState } from 'react';
import { Lock, Monitor, Pencil, Plus, Printer, Ruler, Trash2, User } from 'lucide-react';
import { api, getDeviceId } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { BUILTIN_PAPER_SIZES } from '../../lib/paper';
import { date } from '../../lib/format';
import type { PaperSize, Settings } from '../../lib/types';
import { Page, useTheme } from '../../components/Layout';
import { Badge, Button, Field, Modal, PageHead, PageLoader, Segmented, useConfirm, useLoad, useToast } from '../../components/ui';

export function SettingsPage() {
  const { customer } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const { theme, toggle } = useTheme();
  const { data, reload } = useLoad(async () => {
    const [settings, paperSizes] = await Promise.all([api.settings.get(), api.settings.paperSizes()]);
    return { settings, paperSizes };
  });
  const [s, setS] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);
  const [edit, setEdit] = useState<Partial<PaperSize> | null>(null);
  useEffect(() => { if (data) setS(data.settings); }, [data]);

  if (!data || !s) return <PageLoader />;
  const dirty = JSON.stringify(s) !== JSON.stringify(data.settings);
  const c = customer!;

  async function save() {
    setSaving(true);
    try { await api.settings.update(s!); toast.success('Print defaults saved'); await reload(); }
    catch (e) { toast.error(e); } finally { setSaving(false); }
  }

  async function savePaper() {
    if (!edit) return;
    const body = { name: edit.name?.trim() ?? '', widthMm: Number(edit.widthMm), heightMm: Number(edit.heightMm), isLabel: edit.isLabel ?? true };
    try {
      if (edit.id) await api.settings.updatePaperSize(edit.id, body);
      else await api.settings.createPaperSize(body);
      toast.success('Paper size saved');
      setEdit(null);
      await reload();
    } catch (e) { toast.error(e); }
  }

  async function removePaper(p: PaperSize) {
    if (!(await confirm({ title: `Delete “${p.name}”?`, confirmText: 'Delete', danger: true }))) return;
    try { await api.settings.removePaperSize(p.id); await reload(); toast.success('Deleted'); } catch (e) { toast.error(e); }
  }

  return (
    <Page>
      <PageHead title="Settings" sub="Account, print defaults and paper sizes." />
      <div className="grid g3">
        <div className="stack">
          <div className="card card-pad stack">
            <div className="row"><User size={17} /><h3>Account</h3></div>
            <Info k="Name" v={c.name} />
            <Info k="Email" v={c.email} />
            <Info k="Phone" v={c.phone ?? '—'} />
            <Info k="Business" v={c.organization ?? '—'} />
            <Info k="Member since" v={date(c.createdAt)} />
            <p className="tiny subtle">To change account details or reset your password, contact your admin.</p>
          </div>
          <div className="card card-pad stack">
            <div className="row"><Lock size={17} /><h3>Plan limits</h3></div>
            <Info k="Label designs" v={`${c.maxSamples} max`} />
            <Info k="Signed-in devices" v={`${c.maxDevices} max`} />
            <div className="row small muted"><Monitor size={14} /> This device: <code className="tiny">{getDeviceId().slice(0, 10)}…</code></div>
          </div>
          <div className="card card-pad stack">
            <h3>Appearance</h3>
            <Segmented value={theme as 'light' | 'dark'} onChange={(v) => v !== theme && toggle()} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
          </div>
        </div>

        <div className="span2 stack">
          <div className="card">
            <div className="card-head"><div className="row"><Printer size={17} /><h3>Print defaults</h3></div>
              <Button variant="primary" size="sm" disabled={!dirty} loading={saving} onClick={save}>Save</Button></div>
            <div className="card-body grid g3">
              <Field label="Default paper">
                <select className="select" value={s.paperSize} onChange={(e) => setS({ ...s, paperSize: e.target.value })}>
                  <optgroup label="Built-in">{BUILTIN_PAPER_SIZES.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}</optgroup>
                  {data.paperSizes.length > 0 && <optgroup label="Your sizes">{data.paperSizes.map((p) => <option key={p.id} value={p.name}>{p.name}</option>)}</optgroup>}
                </select>
              </Field>
              <Field label="Printer name" hint="For your reference — choose it in the print dialog">
                <input className="input" value={s.printer} maxLength={120} onChange={(e) => setS({ ...s, printer: e.target.value })} />
              </Field>
              <Field label="Default copies">
                <input className="input" type="number" min={1} max={50} value={s.copies} onChange={(e) => setS({ ...s, copies: Math.min(50, Math.max(1, +e.target.value || 1)) })} />
              </Field>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><div className="row"><Ruler size={17} /><h3>Paper sizes</h3></div>
              <Button size="sm" onClick={() => setEdit({ name: '', widthMm: 50, heightMm: 30, isLabel: true })}><Plus size={14} /> Add size</Button></div>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Name</th><th>Size</th><th>Type</th><th /></tr></thead>
                <tbody>
                  {data.paperSizes.map((p) => (
                    <tr key={p.id}>
                      <td className="strong">{p.name}</td>
                      <td>{p.widthMm} × {p.heightMm} mm</td>
                      <td>{p.isLabel ? 'Label roll' : 'Sheet'}</td>
                      <td className="right nowrap">
                        <Button size="sm" icon variant="ghost" onClick={() => setEdit(p)}><Pencil size={14} /></Button>
                        <Button size="sm" icon variant="ghost" onClick={() => removePaper(p)}><Trash2 size={14} /></Button>
                      </td>
                    </tr>
                  ))}
                  {BUILTIN_PAPER_SIZES.map((p) => (
                    <tr key={p.id}>
                      <td>{p.name} <Badge tone="outline">Built-in</Badge></td>
                      <td className="muted">{p.widthMm} × {p.heightMm} mm</td>
                      <td className="muted">{p.isLabel ? 'Label roll' : 'Sheet'}</td>
                      <td />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit paper size' : 'New paper size'}
        footer={<><Button onClick={() => setEdit(null)}>Cancel</Button><Button variant="primary" onClick={savePaper}>Save</Button></>}>
        {edit && (
          <div className="stack">
            <Field label="Name"><input className="input" autoFocus value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="e.g. Sticker 80x40" /></Field>
            <div className="grid g2">
              <Field label="Width (mm)"><input className="input" type="number" min={10} max={1000} value={edit.widthMm ?? ''} onChange={(e) => setEdit({ ...edit, widthMm: +e.target.value })} /></Field>
              <Field label="Height (mm)"><input className="input" type="number" min={10} max={1000} value={edit.heightMm ?? ''} onChange={(e) => setEdit({ ...edit, heightMm: +e.target.value })} /></Field>
            </div>
            <Field label="Type">
              <Segmented value={edit.isLabel === false ? 'sheet' : 'label'} onChange={(v) => setEdit({ ...edit, isLabel: v === 'label' })}
                options={[{ value: 'label', label: 'Label roll (1 per page)' }, { value: 'sheet', label: 'Sheet (tile labels)' }]} />
            </Field>
          </div>
        )}
      </Modal>
    </Page>
  );
}

const Info = ({ k, v }: { k: string; v: string }) => (
  <div className="row between small"><span className="muted">{k}</span><span className="strong truncate" style={{ maxWidth: '60%' }}>{v}</span></div>
);
