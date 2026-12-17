import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Download, Plus, Search, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { date, initials, num } from '../../lib/format';
import { exportRows } from '../../lib/excel';
import type { SubscriptionStatus } from '../../lib/types';
import { Page } from '../../components/Layout';
import { Alert, Button, Empty, ErrorState, Field, Modal, PageHead, PageLoader, Segmented, SubBadge, useLoad, useToast } from '../../components/ui';

export function CustomersPage() {
  const { data, error, loading, reload } = useLoad(() => api.admin.customers());
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | SubscriptionStatus>('all');
  const [sort, setSort] = useState<'new' | 'prints' | 'name'>('new');
  const navigate = useNavigate();
  const creating = params.get('new') === '1';

  const list = useMemo(() => {
    const t = q.toLowerCase();
    const l = (data ?? []).filter((c) => (status === 'all' || c.subscriptionStatus === status)
      && [c.name, c.email, c.organization, c.phone].some((v) => v?.toLowerCase().includes(t)));
    return [...l].sort((a, b) => sort === 'prints' ? b.totalPrints - a.totalPrints : sort === 'name' ? a.name.localeCompare(b.name) : b.createdAt.localeCompare(a.createdAt));
  }, [data, q, status, sort]);

  const counts = useMemo(() => {
    const c = { all: 0, active: 0, inactive: 0, expired: 0 } as Record<string, number>;
    (data ?? []).forEach((x) => { c.all!++; c[x.subscriptionStatus]!++; });
    return c;
  }, [data]);

  if (loading && !data) return <PageLoader />;
  if (error) return <Page><ErrorState error={error} onRetry={reload} /></Page>;

  return (
    <Page>
      <PageHead title="Customers" sub={`${num(data!.length)} accounts`}
        actions={<>
          <Button onClick={() => exportRows('customers.xlsx', list.map((c) => ({ Name: c.name, Email: c.email, Phone: c.phone ?? '', Business: c.organization ?? '', Status: c.subscriptionStatus, Until: c.subscriptionUntil ? date(c.subscriptionUntil) : '', Labels: c.totalPrints, Joined: date(c.createdAt) })))}><Download size={16} /> Export</Button>
          <Button variant="primary" onClick={() => setParams({ new: '1' })}><Plus size={16} /> Add customer</Button>
        </>} />

      <div className="row wrap between" style={{ marginBottom: 12, gap: 12 }}>
        <div className="row wrap" style={{ gap: 10 }}>
          <div className="input-group" style={{ width: 280, maxWidth: '100%' }}><Search size={15} /><input className="input" placeholder="Name, email, phone, business…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <Segmented value={status} onChange={setStatus} options={(['all', 'active', 'inactive', 'expired'] as const).map((s) => ({ value: s, label: <>{s[0]!.toUpperCase() + s.slice(1)} <span className="subtle">{counts[s]}</span></> }))} />
        </div>
        <select className="select" style={{ width: 170 }} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
          <option value="new">Newest first</option><option value="prints">Most labels</option><option value="name">Name A–Z</option>
        </select>
      </div>

      <div className="card table-wrap">
        {list.length === 0 ? <Empty icon={<Users size={22} />} title={data!.length ? 'No matches' : 'No customers yet'}>{data!.length ? 'Try another search or filter.' : 'Customers appear here when they sign up, or add one yourself.'}</Empty> : (
          <table className="table">
            <thead><tr><th>Customer</th><th>Phone</th><th>Subscription</th><th className="num">Labels</th><th>Limits</th><th>Joined</th></tr></thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="clickable" onClick={() => navigate(`/admin/customers/${c.id}`)}>
                  <td><div className="row"><span className="avatar">{initials(c.name)}</span><div><div className="strong">{c.name}</div><div className="tiny subtle">{c.email}{c.organization ? ` · ${c.organization}` : ''}</div></div></div></td>
                  <td className="muted nowrap">{c.phone ?? '—'}</td>
                  <td><SubBadge status={c.subscriptionStatus} />{c.subscriptionUntil && <div className="tiny subtle" style={{ marginTop: 2 }}>until {date(c.subscriptionUntil)}</div>}</td>
                  <td className="num strong">{num(c.totalPrints)}</td>
                  <td className="small muted nowrap">{c.maxSamples} designs · {c.maxDevices} devices</td>
                  <td className="muted nowrap">{date(c.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <CreateCustomerModal open={creating} onClose={() => setParams({})} onCreated={(id) => { setParams({}); navigate(`/admin/customers/${id}`); }} />
    </Page>
  );
}

function CreateCustomerModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const toast = useToast();
  const blank = { name: '', email: '', phone: '', organization: '', password: '' };
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setF({ ...blank, password: Math.random().toString(36).slice(2, 10) }); setErr(''); } }, [open]); // eslint-disable-line
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setErr('');
    try {
      const c = await api.admin.createCustomer({ ...f, phone: f.phone || undefined, organization: f.organization || undefined });
      toast.success(`${c.name} added`);
      onCreated(c.id);
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Add customer" sub="They can sign in right away with these credentials."
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} type="submit" form="new-cust">Create customer</Button></>}>
      <form id="new-cust" className="stack" onSubmit={submit}>
        {err && <Alert tone="danger">{err}</Alert>}
        <div className="grid g2">
          <Field label="Name"><input className="input" required autoFocus value={f.name} onChange={set('name')} /></Field>
          <Field label="Phone"><input className="input" value={f.phone} onChange={set('phone')} /></Field>
        </div>
        <Field label="Email"><input className="input" type="email" required value={f.email} onChange={set('email')} /></Field>
        <Field label="Business"><input className="input" value={f.organization} onChange={set('organization')} /></Field>
        <Field label="Temporary password" hint="Share it with the customer securely. Min 6 characters."><input className="input mono" required minLength={6} value={f.password} onChange={set('password')} /></Field>
      </form>
    </Modal>
  );
}
