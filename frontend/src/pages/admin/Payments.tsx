import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, CreditCard, Download, RotateCcw, Search, X } from 'lucide-react';
import { api } from '../../lib/api';
import { dateTime, npr, num } from '../../lib/format';
import { exportRows } from '../../lib/excel';
import type { Payment, PaymentStatus } from '../../lib/types';
import { Page } from '../../components/Layout';
import { Button, Empty, ErrorState, MethodBadge, PageHead, PageLoader, PayBadge, Segmented, Stat, useConfirm, useLoad, useToast } from '../../components/ui';

export function PaymentsPage() {
  const { data, error, loading, reload, setData } = useLoad(() => api.admin.payments());
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') ?? 'all') as 'all' | PaymentStatus;
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();
  const confirm = useConfirm();

  const list = useMemo(() => (data ?? []).filter((p) => (status === 'all' || p.status === status)
    && [p.customerName, p.txnRef].some((v) => v.toLowerCase().includes(q.toLowerCase()))), [data, status, q]);

  async function set(p: Payment, s: PaymentStatus) {
    if (s === 'rejected' && !(await confirm({ title: 'Reject this payment?', body: <>Rejecting does <strong>not</strong> change {p.customerName}’s subscription automatically — adjust it from their profile if needed.</>, confirmText: 'Reject', danger: true }))) return;
    setBusy(p.id);
    try {
      const u = await api.admin.setPaymentStatus(p.id, s);
      setData((l) => l?.map((x) => (x.id === u.id ? u : x)) ?? null);
      toast.success(`Payment ${s}`);
    } catch (e) { toast.error(e); } finally { setBusy(null); }
  }

  if (loading && !data) return <PageLoader />;
  if (error) return <Page><ErrorState error={error} onRetry={reload} /></Page>;
  const all = data!;
  const sum = (s: PaymentStatus) => all.filter((p) => p.status === s).reduce((a, p) => a + p.amount, 0);
  const count = (s: PaymentStatus) => all.filter((p) => p.status === s).length;

  return (
    <Page>
      <PageHead title="Payments" sub="Verify Khalti and eSewa payments."
        actions={<Button onClick={() => exportRows('payments.xlsx', list.map((p) => ({ Date: dateTime(p.createdAt), Customer: p.customerName, Method: p.method, Reference: p.txnRef, Months: p.planMonths, Amount: p.amount, Status: p.status })))}><Download size={16} /> Export</Button>} />
      <div className="grid g3" style={{ marginBottom: 16 }}>
        <Stat icon={<CreditCard size={15} />} label="Pending" value={npr(sum('pending'))} foot={`${count('pending')} payments to review`} />
        <Stat icon={<Check size={15} />} label="Verified" value={npr(sum('verified'))} foot={`${count('verified')} payments`} />
        <Stat icon={<X size={15} />} label="Rejected" value={npr(sum('rejected'))} foot={`${count('rejected')} payments`} />
      </div>
      <div className="row wrap between" style={{ marginBottom: 12, gap: 12 }}>
        <Segmented value={status} onChange={(v) => setParams(v === 'all' ? {} : { status: v })} options={[
          { value: 'all', label: <>All <span className="subtle">{all.length}</span></> },
          { value: 'pending', label: <>Pending <span className="subtle">{count('pending')}</span></> },
          { value: 'verified', label: 'Verified' }, { value: 'rejected', label: 'Rejected' },
        ]} />
        <div className="input-group" style={{ width: 280, maxWidth: '100%' }}><Search size={15} /><input className="input" placeholder="Customer or reference…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>
      <div className="card table-wrap">
        {list.length === 0 ? <Empty icon={<CreditCard size={22} />} title={status === 'pending' ? 'All caught up' : 'No payments'}>{status === 'pending' ? 'No payments are waiting for verification.' : undefined}</Empty> : (
          <table className="table">
            <thead><tr><th>Customer</th><th>Date</th><th>Method</th><th>Reference</th><th>Plan</th><th className="num">Amount</th><th>Status</th><th className="right">Action</th></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td><Link to={`/admin/customers/${p.customerId}`} className="strong" style={{ textDecoration: 'none' }}>{p.customerName}</Link></td>
                  <td className="muted nowrap">{dateTime(p.createdAt)}</td>
                  <td><MethodBadge method={p.method} /></td>
                  <td><code className="small">{p.txnRef}</code></td>
                  <td>{p.planMonths} mo</td>
                  <td className="num strong">{npr(p.amount)}</td>
                  <td><PayBadge status={p.status} /></td>
                  <td className="right nowrap">
                    {p.status === 'pending' ? (
                      <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
                        <Button size="sm" variant="accent" loading={busy === p.id} onClick={() => set(p, 'verified')}><Check size={14} /> Verify</Button>
                        <Button size="sm" variant="danger" disabled={busy === p.id} onClick={() => set(p, 'rejected')}><X size={14} /></Button>
                      </div>
                    ) : (
                      <Button size="sm" variant="ghost" disabled={busy === p.id} onClick={() => set(p, 'pending')} title="Move back to pending"><RotateCcw size={14} /> Undo</Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="tiny subtle mt">{num(list.length)} shown</p>
    </Page>
  );
}
