import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Layers, Printer, Search, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { dateTime, num } from '../../lib/format';
import { exportRows } from '../../lib/excel';
import { Page } from '../../components/Layout';
import { ActivityChart } from '../../components/ActivityChart';
import { Button, Empty, ErrorState, PageHead, PageLoader, Segmented, Stat, useLoad } from '../../components/ui';

export function PrintsPage() {
  const { data, error, loading, reload } = useLoad(() => api.admin.prints(500));
  const [q, setQ] = useState('');
  const [range, setRange] = useState<'7' | '30' | 'all'>('30');
  const list = useMemo(() => {
    const cutoff = range === 'all' ? 0 : Date.now() - +range * 86_400_000;
    const t = q.toLowerCase();
    return (data ?? []).filter((p) => new Date(p.createdAt).getTime() >= cutoff && [p.customerName, p.customerEmail, p.sampleName].some((v) => v?.toLowerCase().includes(t)));
  }, [data, q, range]);

  if (loading && !data) return <PageLoader />;
  if (error) return <Page><ErrorState error={error} onRetry={reload} /></Page>;
  const total = list.reduce((s, p) => s + p.labelCount, 0);
  const customers = new Set(list.map((p) => p.customerId)).size;

  return (
    <Page>
      <PageHead title="Print activity" sub="Latest 500 print runs across all customers."
        actions={<Button onClick={() => exportRows('print-runs.xlsx', list.map((p) => ({ Date: dateTime(p.createdAt), Customer: p.customerName, Email: p.customerEmail, Design: p.sampleName, Labels: p.labelCount })))}><Download size={16} /> Export</Button>} />
      <div className="grid g3" style={{ marginBottom: 16 }}>
        <Stat icon={<Printer size={15} />} label="Labels" value={num(total)} />
        <Stat icon={<Layers size={15} />} label="Runs" value={num(list.length)} />
        <Stat icon={<Users size={15} />} label="Active customers" value={num(customers)} />
      </div>
      <div className="card card-pad" style={{ marginBottom: 16 }}><ActivityChart runs={data!} days={30} /></div>
      <div className="row wrap between" style={{ marginBottom: 12, gap: 12 }}>
        <div className="input-group" style={{ width: 280, maxWidth: '100%' }}><Search size={15} /><input className="input" placeholder="Customer or design…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Segmented value={range} onChange={setRange} options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: 'all', label: 'All' }]} />
      </div>
      <div className="card table-wrap">
        {list.length === 0 ? <Empty icon={<Printer size={22} />} title="No print runs in this range" /> : (
          <table className="table">
            <thead><tr><th>Customer</th><th>Design</th><th className="num">Labels</th><th>When</th></tr></thead>
            <tbody>{list.map((p) => (
              <tr key={p.id}>
                <td><Link to={`/admin/customers/${p.customerId}`} className="strong" style={{ textDecoration: 'none' }}>{p.customerName}</Link><div className="tiny subtle">{p.customerEmail}</div></td>
                <td>{p.sampleName}</td><td className="num strong">{num(p.labelCount)}</td><td className="muted nowrap">{dateTime(p.createdAt)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </Page>
  );
}
