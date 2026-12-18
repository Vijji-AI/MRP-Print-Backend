import { Link } from 'react-router-dom';
import { ArrowRight, Banknote, Clock, Printer, Tags, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { ago, initials, npr, num } from '../../lib/format';
import { Page } from '../../components/Layout';
import { ActivityChart } from '../../components/ActivityChart';
import { Alert, Empty, ErrorState, MethodBadge, PageHead, PageLoader, PayBadge, Stat, SubBadge, useLoad } from '../../components/ui';

export function AdminDashboard() {
  const { data, error, loading, reload } = useLoad(async () => {
    const [d, prints, customers] = await Promise.all([api.admin.dashboard(), api.admin.prints(500), api.admin.customers()]);
    return { d, prints, customers };
  });
  if (loading && !data) return <PageLoader />;
  if (error || !data) return <Page><ErrorState error={error ?? 'No data'} onRetry={reload} /></Page>;
  const { d, prints, customers } = data;
  const active = customers.filter((c) => c.subscriptionStatus === 'active').length;
  const expiring = customers.filter((c) => c.subscriptionStatus === 'active' && c.subscriptionUntil && new Date(c.subscriptionUntil).getTime() - Date.now() < 7 * 86_400_000);

  return (
    <Page>
      <PageHead title="Overview" sub="Business health at a glance." actions={<Link to="/admin/customers?new=1" className="btn primary"><Users size={16} /> Add customer</Link>} />

      {d.counts.pendingPayments > 0 && (
        <div style={{ marginBottom: 16 }}>
          <Alert tone="warn" title={`${d.counts.pendingPayments} payment${d.counts.pendingPayments > 1 ? 's' : ''} waiting for verification`}
            action={<Link to="/admin/payments?status=pending" className="btn sm primary">Review</Link>}>
            Customers get access immediately; verify or reject to keep records clean.
          </Alert>
        </div>
      )}

      <div className="grid g4">
        <Stat icon={<Banknote size={15} />} label="Verified revenue" value={npr(d.revenue)} foot={`${d.counts.verifiedPayments} verified payments`} />
        <Stat icon={<Users size={15} />} label="Customers" value={num(d.counts.customers)} foot={`${active} active subscriptions`} />
        <Stat icon={<Printer size={15} />} label="Labels printed" value={num(d.totalPrints)} foot="All customers, all time" />
        <Stat icon={<Tags size={15} />} label="Label designs" value={num(d.counts.samples)} foot="Across all customers" />
      </div>

      <div className="grid g3 mt">
        <div className="card span2">
          <div className="card-head"><div><h3>Print volume</h3><p>Labels per day, all customers</p></div><Link to="/admin/prints" className="btn sm ghost">Details <ArrowRight size={14} /></Link></div>
          <div className="card-body"><ActivityChart runs={prints} days={30} /></div>
        </div>
        <div className="card">
          <div className="card-head"><div><h3>Expiring soon</h3><p>Within 7 days</p></div><Clock size={16} className="subtle" /></div>
          <div className="card-body stack">
            {expiring.length === 0 ? <p className="small subtle">No subscriptions expiring this week.</p> : expiring.slice(0, 6).map((c) => (
              <Link key={c.id} to={`/admin/customers/${c.id}`} className="row" style={{ textDecoration: 'none' }}>
                <span className="avatar">{initials(c.name)}</span>
                <div className="grow"><div className="small strong truncate">{c.name}</div><div className="tiny subtle">ends {ago(c.subscriptionUntil).replace(' ago', '')}</div></div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="grid g2 mt">
        <div className="card">
          <div className="card-head"><h3>Recent payments</h3><Link to="/admin/payments" className="btn sm ghost">All <ArrowRight size={14} /></Link></div>
          {d.recentPayments.length === 0 ? <Empty title="No payments yet" /> : (
            <div className="table-wrap"><table className="table compact">
              <tbody>
                {d.recentPayments.map((p) => (
                  <tr key={p.id}>
                    <td><Link to={`/admin/customers/${p.customerId}`} className="strong" style={{ textDecoration: 'none' }}>{p.customerName}</Link><div className="tiny subtle">{ago(p.createdAt)}</div></td>
                    <td><MethodBadge method={p.method} /></td>
                    <td className="num strong">{npr(p.amount)}</td>
                    <td className="right"><PayBadge status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </div>
        <div className="card">
          <div className="card-head"><h3>Top customers</h3><Link to="/admin/customers" className="btn sm ghost">All <ArrowRight size={14} /></Link></div>
          {d.topCustomers.length === 0 ? <Empty title="No customers yet" /> : (
            <div className="table-wrap"><table className="table compact">
              <tbody>
                {d.topCustomers.map((c) => (
                  <tr key={c.id} className="clickable">
                    <td><Link to={`/admin/customers/${c.id}`} className="row" style={{ textDecoration: 'none' }}><span className="avatar">{initials(c.name)}</span><div><div className="strong">{c.name}</div><div className="tiny subtle">{c.organization ?? c.email}</div></div></Link></td>
                    <td><SubBadge status={c.subscriptionStatus} /></td>
                    <td className="num"><span className="strong">{num(c.totalPrints)}</span> <span className="tiny subtle">labels</span></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </div>
      </div>

      <div className="card mt">
        <div className="card-head"><h3>Latest print runs</h3></div>
        {d.recentPrintRuns.length === 0 ? <Empty title="No print runs yet" /> : (
          <div className="table-wrap"><table className="table compact">
            <thead><tr><th>Customer</th><th>Design</th><th className="num">Labels</th><th>When</th></tr></thead>
            <tbody>
              {d.recentPrintRuns.map((r) => (
                <tr key={r.id}>
                  <td><Link to={`/admin/customers/${r.customerId}`} style={{ textDecoration: 'none' }} className="strong">{r.customerName}</Link></td>
                  <td>{r.sampleName}</td>
                  <td className="num">{num(r.labelCount)}</td>
                  <td className="muted">{ago(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>
    </Page>
  );
}
