import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CalendarClock, ChevronLeft, KeyRound, Laptop, LogOut, Pencil, Plus, Printer, Save, Tags, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { ago, date, dateTime, describeUA, initials, npr, num } from '../../lib/format';
import type { Customer, SubscriptionStatus } from '../../lib/types';
import { Page } from '../../components/Layout';
import { SampleCard } from '../customer/Samples';
import {
  Badge, Button, Empty, ErrorState, Field, MethodBadge, Modal, PageLoader, PayBadge, Progress, Segmented, SubBadge,
  useConfirm, useLoad, useToast,
} from '../../components/ui';

type Tab = 'overview' | 'designs' | 'payments' | 'prints' | 'devices';

export function CustomerDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>('overview');
  const { data, error, loading, reload, setData } = useLoad(async () => {
    const [customers, samples, payments, prints, devices] = await Promise.all([
      api.admin.customers(), api.samples.list(id), api.admin.payments(), api.admin.prints(500), api.admin.devices(id!),
    ]);
    const c = customers.find((x) => x.id === id);
    if (!c) throw new Error('Customer not found');
    return { c, samples, payments: payments.filter((p) => p.customerId === id), prints: prints.filter((p) => p.customerId === id), devices };
  }, [id]);
  const [editOpen, setEditOpen] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);

  if (loading && !data) return <PageLoader />;
  if (error || !data) return <Page><ErrorState error={error ?? ''} onRetry={reload} /></Page>;
  const { c } = data;
  const setC = (nc: Customer) => setData({ ...data, c: nc });

  async function remove() {
    if (!(await confirm({ title: `Delete ${c.name}?`, body: <>This permanently deletes the account with <strong>{data!.samples.length} designs</strong>, {data!.payments.length} payments and all print history. This can’t be undone.</>, confirmText: 'Delete customer', danger: true }))) return;
    try { await api.admin.deleteCustomer(c.id); toast.success('Customer deleted'); navigate('/admin/customers'); } catch (e) { toast.error(e); }
  }
  async function revoke(did: string) {
    if (!(await confirm({ title: 'Sign out this device?', body: 'The browser will be signed out on its next request and the device slot freed.', confirmText: 'Sign out device' }))) return;
    try { await api.admin.revokeDevice(c.id, did); toast.success('Device signed out'); await reload(); } catch (e) { toast.error(e); }
  }
  async function delSample(sid: string, name: string) {
    if (!(await confirm({ title: `Delete “${name}”?`, confirmText: 'Delete', danger: true }))) return;
    try { await api.samples.remove(sid); toast.success('Design deleted'); await reload(); } catch (e) { toast.error(e); }
  }

  const paid = data.payments.filter((p) => p.status === 'verified').reduce((s, p) => s + p.amount, 0);

  return (
    <Page>
      <div className="crumbs"><Link to="/admin/customers"><ChevronLeft size={14} style={{ verticalAlign: -2 }} /> Customers</Link></div>
      <div className="page-head">
        <div className="row" style={{ gap: 14 }}>
          <span className="avatar lg">{initials(c.name)}</span>
          <div>
            <div className="row" style={{ gap: 10 }}><h1>{c.name}</h1><SubBadge status={c.subscriptionStatus} /></div>
            <p className="muted">{c.email}{c.phone ? ` · ${c.phone}` : ''}{c.organization ? ` · ${c.organization}` : ''}</p>
          </div>
        </div>
        <div className="page-actions">
          <Button onClick={() => setPwOpen(true)}><KeyRound size={16} /> Reset password</Button>
          <Button onClick={() => setEditOpen(true)}><Pencil size={16} /> Edit</Button>
          <Button variant="primary" onClick={() => setSubOpen(true)}><CalendarClock size={16} /> Subscription</Button>
        </div>
      </div>

      <div style={{ marginBottom: 18 }}>
        <Segmented value={tab} onChange={setTab} options={[
          { value: 'overview', label: 'Overview' },
          { value: 'designs', label: <>Designs <span className="subtle">{data.samples.length}</span></> },
          { value: 'payments', label: <>Payments <span className="subtle">{data.payments.length}</span></> },
          { value: 'prints', label: <>Prints <span className="subtle">{data.prints.length}</span></> },
          { value: 'devices', label: <>Devices <span className="subtle">{data.devices.length}</span></> },
        ]} />
      </div>

      {tab === 'overview' && (
        <div className="grid g3">
          <div className="card card-pad stack">
            <h3>Subscription</h3>
            <div className="row between small"><span className="muted">Status</span><SubBadge status={c.subscriptionStatus} /></div>
            <div className="row between small"><span className="muted">Valid until</span><span className="strong">{date(c.subscriptionUntil)}</span></div>
            <div className="row between small"><span className="muted">Verified revenue</span><span className="strong">{npr(paid)}</span></div>
            <Button size="sm" onClick={() => setSubOpen(true)}>Change subscription</Button>
          </div>
          <div className="card card-pad stack">
            <h3>Usage</h3>
            <div className="row between small"><span className="muted">Labels printed</span><span className="strong">{num(c.totalPrints)}</span></div>
            <div className="small"><div className="row between"><span className="muted">Designs</span><span className="strong">{data.samples.length} / {c.maxSamples}</span></div><div style={{ marginTop: 6 }}><Progress value={data.samples.length} max={c.maxSamples} /></div></div>
            <div className="small"><div className="row between"><span className="muted">Devices</span><span className="strong">{data.devices.length} / {c.maxDevices}</span></div><div style={{ marginTop: 6 }}><Progress value={data.devices.length} max={c.maxDevices} /></div></div>
          </div>
          <div className="card card-pad stack">
            <h3>Account</h3>
            <div className="row between small"><span className="muted">Joined</span><span>{date(c.createdAt)}</span></div>
            <div className="row between small"><span className="muted">Last print</span><span>{data.prints[0] ? ago(data.prints[0].createdAt) : '—'}</span></div>
            <div className="row between small"><span className="muted">Last seen</span><span>{data.devices[0] ? ago(data.devices[0].lastSeenAt) : '—'}</span></div>
            <hr className="hr" style={{ margin: '4px 0' }} />
            <Button size="sm" variant="danger" onClick={remove}><Trash2 size={14} /> Delete customer</Button>
          </div>
        </div>
      )}

      {tab === 'designs' && (
        <>
          <div className="row between" style={{ marginBottom: 12 }}>
            <span className="muted small">{data.samples.length} of {c.maxSamples} design slots used</span>
            <Link to={`/admin/samples/new?customerId=${c.id}`} className="btn primary sm"><Plus size={14} /> New design for {c.name.split(' ')[0]}</Link>
          </div>
          {data.samples.length === 0 ? <div className="card"><Empty icon={<Tags size={22} />} title="No designs yet">Create one on their behalf to help them get started.</Empty></div> : (
            <div className="grid g3">
              {data.samples.map((s) => (
                <SampleCard key={s.id} s={s} to={`/admin/samples/${s.id}`} actions={<Button size="sm" icon variant="ghost" onClick={() => delSample(s.id, s.name)}><Trash2 size={14} /></Button>} />
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'payments' && (
        <div className="card table-wrap">
          {data.payments.length === 0 ? <Empty title="No payments" /> : (
            <table className="table"><thead><tr><th>Date</th><th>Plan</th><th>Method</th><th>Reference</th><th className="num">Amount</th><th>Status</th></tr></thead>
              <tbody>{data.payments.map((p) => (
                <tr key={p.id}><td className="muted">{dateTime(p.createdAt)}</td><td>{p.planMonths} mo</td><td><MethodBadge method={p.method} /></td><td><code className="small">{p.txnRef}</code></td><td className="num strong">{npr(p.amount)}</td><td><PayBadge status={p.status} /></td></tr>
              ))}</tbody></table>
          )}
        </div>
      )}

      {tab === 'prints' && (
        <div className="card table-wrap">
          {data.prints.length === 0 ? <Empty icon={<Printer size={22} />} title="No print runs" /> : (
            <table className="table"><thead><tr><th>Design</th><th className="num">Labels</th><th>When</th></tr></thead>
              <tbody>{data.prints.map((p) => <tr key={p.id}><td className="strong">{p.sampleName}</td><td className="num">{num(p.labelCount)}</td><td className="muted">{dateTime(p.createdAt)}</td></tr>)}</tbody></table>
          )}
        </div>
      )}

      {tab === 'devices' && (
        <div className="card table-wrap">
          {data.devices.length === 0 ? <Empty icon={<Laptop size={22} />} title="No signed-in devices" /> : (
            <table className="table"><thead><tr><th>Device</th><th>Last active</th><th>First signed in</th><th /></tr></thead>
              <tbody>{data.devices.map((d) => (
                <tr key={d.id}>
                  <td><div className="row"><Laptop size={16} className="subtle" /><div><div className="strong">{describeUA(d.userAgent)}</div><div className="tiny subtle mono">{d.deviceId.slice(0, 12)}…</div></div></div></td>
                  <td>{ago(d.lastSeenAt)}</td><td className="muted">{date(d.createdAt)}</td>
                  <td className="right"><Button size="sm" variant="danger" onClick={() => revoke(d.id)}><LogOut size={14} /> Sign out</Button></td>
                </tr>
              ))}</tbody></table>
          )}
        </div>
      )}

      <EditModal open={editOpen} c={c} onClose={() => setEditOpen(false)} onSaved={(nc) => { setC(nc); setEditOpen(false); }} />
      <SubscriptionModal open={subOpen} c={c} onClose={() => setSubOpen(false)} onSaved={(nc) => { setC(nc); setSubOpen(false); }} />
      <ResetPasswordModal open={pwOpen} name={c.name} onClose={() => setPwOpen(false)} onSubmit={(pw) => api.admin.resetCustomerPassword(c.id, pw)} />
    </Page>
  );
}

function EditModal({ open, c, onClose, onSaved }: { open: boolean; c: Customer; onClose: () => void; onSaved: (c: Customer) => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: '', phone: '', organization: '', maxSamples: 3, maxDevices: 2 });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setF({ name: c.name, phone: c.phone ?? '', organization: c.organization ?? '', maxSamples: c.maxSamples, maxDevices: c.maxDevices }); }, [open, c]);
  async function save() {
    setBusy(true);
    try {
      onSaved(await api.admin.updateCustomer(c.id, { name: f.name, phone: f.phone || null, organization: f.organization || null, maxSamples: f.maxSamples, maxDevices: f.maxDevices }));
      toast.success('Customer updated');
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Edit customer" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}><Save size={16} /> Save</Button></>}>
      <div className="stack">
        <Field label="Name"><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="grid g2">
          <Field label="Phone"><input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <Field label="Business"><input className="input" value={f.organization} onChange={(e) => setF({ ...f, organization: e.target.value })} /></Field>
        </div>
        <hr className="hr" style={{ margin: '4px 0' }} />
        <div className="grid g2">
          <Field label="Max designs" hint="0 blocks new designs"><input className="input" type="number" min={0} max={10000} value={f.maxSamples} onChange={(e) => setF({ ...f, maxSamples: Math.max(0, +e.target.value || 0) })} /></Field>
          <Field label="Max devices" hint="0 locks the account"><input className="input" type="number" min={0} max={100} value={f.maxDevices} onChange={(e) => setF({ ...f, maxDevices: Math.max(0, +e.target.value || 0) })} /></Field>
        </div>
      </div>
    </Modal>
  );
}

function SubscriptionModal({ open, c, onClose, onSaved }: { open: boolean; c: Customer; onClose: () => void; onSaved: (c: Customer) => void }) {
  const toast = useToast();
  const [status, setStatus] = useState<SubscriptionStatus>('active');
  const [until, setUntil] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setStatus(c.subscriptionStatus);
    setUntil(c.subscriptionUntil ? c.subscriptionUntil.slice(0, 10) : '');
  }, [open, c]);
  const extend = (months: number) => {
    const base = until && new Date(until) > new Date() ? new Date(until) : new Date();
    base.setMonth(base.getMonth() + months);
    setUntil(base.toISOString().slice(0, 10));
    setStatus('active');
  };
  async function save() {
    setBusy(true);
    try {
      const iso = until ? new Date(`${until}T23:59:59`).toISOString() : null;
      onSaved(await api.admin.setSubscription(c.id, status, iso));
      toast.success('Subscription updated');
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Subscription" sub={c.name}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>Save</Button></>}>
      <div className="stack">
        <Field label="Status"><Segmented value={status} onChange={setStatus} options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }, { value: 'expired', label: 'Expired' }]} /></Field>
        <Field label="Valid until" hint="An active plan past this date shows as expired automatically.">
          <input className="input" type="date" value={until} onChange={(e) => setUntil(e.target.value)} />
        </Field>
        <div className="row wrap" style={{ gap: 6 }}>
          <span className="small muted">Quick extend:</span>
          {[1, 3, 6, 12].map((m) => <Button key={m} size="sm" onClick={() => extend(m)}>+{m} mo</Button>)}
          {until && <Button size="sm" variant="ghost" onClick={() => setUntil('')}>Clear date</Button>}
        </div>
        {status === 'active' && !until && <Badge tone="amber">Active with no end date</Badge>}
      </div>
    </Modal>
  );
}

export function ResetPasswordModal({ open, name, onClose, onSubmit }: { open: boolean; name: string; onClose: () => void; onSubmit: (pw: string) => Promise<unknown> }) {
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setPw(Math.random().toString(36).slice(2, 6) + Math.random().toString(36).slice(2, 8).toUpperCase()); }, [open]);
  async function go() {
    setBusy(true);
    try { await onSubmit(pw); toast.success(`Password reset for ${name}`); onClose(); } catch (e) { toast.error(e); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Reset password" sub={`Set a new password for ${name}.`}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} disabled={pw.length < 6} onClick={go}>Reset password</Button></>}>
      <div className="stack">
        <Field label="New password" hint="Min 6 characters. Copy it now and share it securely.">
          <div className="row"><input className="input mono" value={pw} onChange={(e) => setPw(e.target.value)} />
            <Button onClick={() => { void navigator.clipboard?.writeText(pw); toast.info('Copied'); }}>Copy</Button></div>
        </Field>
      </div>
    </Modal>
  );
}
