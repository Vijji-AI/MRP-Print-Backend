import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CalendarClock, FileSpreadsheet, Layers, Plus, Printer, Sparkles, Tags } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { ago, daysUntil, date, num } from '../../lib/format';
import { Page } from '../../components/Layout';
import { LabelPreview, fitScale } from '../../components/LabelPreview';
import { SAMPLE_ROW } from '../../lib/fields';
import { Alert, Badge, Empty, Progress, Stat, SubBadge, useLoad } from '../../components/ui';
import { ActivityChart } from '../../components/ActivityChart';

export function CustomerDashboard() {
  const { customer } = useAuth();
  const [params] = useSearchParams();
  const { data } = useLoad(async () => {
    const [samples, prints] = await Promise.all([api.samples.list(), api.prints.list()]);
    return { samples, prints };
  });
  const c = customer!;
  const days = daysUntil(c.subscriptionUntil);
  const samples = data?.samples ?? [];
  const prints = data?.prints ?? [];
  const last30 = prints.filter((p) => Date.now() - new Date(p.createdAt).getTime() < 30 * 86_400_000).reduce((s, p) => s + p.labelCount, 0);
  const firstName = c.name.split(' ')[0];

  return (
    <Page>
      <div className="page-head">
        <div>
          <h1>{params.get('welcome') ? `Welcome to PrintMRP, ${firstName}!` : `Hello, ${firstName}`}</h1>
          <p>{c.organization ? `${c.organization} · ` : ''}Here’s what’s happening with your labels.</p>
        </div>
        <div className="page-actions">
          <Link to="/app/samples/new" className="btn"><Plus size={16} /> New design</Link>
          <Link to="/app/print" className="btn primary"><Printer size={16} /> Print labels</Link>
        </div>
      </div>

      {c.subscriptionStatus !== 'active' ? (
        <div style={{ marginBottom: 20 }}>
          <Alert tone="warn" title={c.subscriptionStatus === 'expired' ? 'Your subscription has expired' : 'Activate your subscription to start printing'}
            action={<Link to="/app/billing" className="btn sm primary">Choose a plan</Link>}>
            You can design labels for free. Printing needs an active plan — pay with Khalti or eSewa.
          </Alert>
        </div>
      ) : days !== null && days <= 7 ? (
        <div style={{ marginBottom: 20 }}>
          <Alert tone="warn" title={`Your plan renews in ${days} day${days === 1 ? '' : 's'}`} action={<Link to="/app/billing" className="btn sm">Renew</Link>}>
            Active until {date(c.subscriptionUntil)}.
          </Alert>
        </div>
      ) : null}

      <div className="grid g4">
        <Stat icon={<Printer size={15} />} label="Labels printed" value={num(c.totalPrints)} foot="All time" />
        <Stat icon={<Layers size={15} />} label="Last 30 days" value={num(last30)} foot={`${prints.filter((p) => Date.now() - new Date(p.createdAt).getTime() < 30 * 86_400_000).length} print runs`} />
        <div className="card stat">
          <div className="stat-label"><span className="stat-icon"><Tags size={15} /></span>Label designs</div>
          <div className="stat-value">{samples.length}<span className="subtle" style={{ fontSize: 16 }}> / {c.maxSamples}</span></div>
          <div style={{ marginTop: 8 }}><Progress value={samples.length} max={c.maxSamples} /></div>
        </div>
        <div className="card stat">
          <div className="stat-label"><span className="stat-icon"><CalendarClock size={15} /></span>Subscription</div>
          <div className="stat-value" style={{ fontSize: 20, marginTop: 14 }}><SubBadge status={c.subscriptionStatus} /></div>
          <div className="stat-foot">{c.subscriptionUntil ? `${c.subscriptionStatus === 'active' ? 'Until' : 'Ended'} ${date(c.subscriptionUntil)}` : 'No plan yet'}</div>
        </div>
      </div>

      <div className="grid g3 mt">
        <div className="card span2">
          <div className="card-head"><div><h3>Labels printed</h3><p>Last 14 days</p></div><Link to="/app/history" className="btn sm ghost">History <ArrowRight size={14} /></Link></div>
          <div className="card-body"><ActivityChart runs={prints} days={14} /></div>
        </div>
        {(() => {
          const steps = [
            { done: samples.length > 0, icon: <Tags size={16} />, t: 'Design your first label', to: '/app/samples/new' },
            { done: c.subscriptionStatus === 'active', icon: <Sparkles size={16} />, t: 'Activate a plan', to: '/app/billing' },
            { done: prints.length > 0, icon: <FileSpreadsheet size={16} />, t: 'Print from a spreadsheet', to: '/app/print' },
          ];
          const allDone = steps.every((s) => s.done);
          const items = allDone ? [
            { done: false, icon: <Printer size={16} />, t: 'Start a print run', to: '/app/print' },
            { done: false, icon: <Plus size={16} />, t: 'New label design', to: '/app/samples/new' },
            { done: false, icon: <CalendarClock size={16} />, t: 'Billing & receipts', to: '/app/billing' },
          ] : steps;
          return (
            <div className="card">
              <div className="card-head"><h3>{allDone ? 'Quick actions' : 'Get started'}</h3>{!allDone && <span className="small subtle">{steps.filter((s) => s.done).length} / 3</span>}</div>
              <div className="card-body stack">
                {items.map((s) => (
                  <Link key={s.t} to={s.to} className="row" style={{ textDecoration: 'none', gap: 12 }}>
                    <span className="stat-icon" style={s.done ? { background: 'var(--accent-soft)', color: 'var(--accent-text)' } : undefined}>{s.icon}</span>
                    <span className={`grow small strong ${s.done ? 'subtle' : ''}`} style={s.done ? { textDecoration: 'line-through' } : undefined}>{s.t}</span>
                    {s.done ? <Badge tone="green">Done</Badge> : <ArrowRight size={15} className="subtle" />}
                  </Link>
                ))}
              </div>
            </div>
          );
        })()}
      </div>

      <div className="row between mt-lg" style={{ marginBottom: 12 }}>
        <h2>Your designs</h2>
        <Link to="/app/samples" className="btn sm ghost">View all <ArrowRight size={14} /></Link>
      </div>
      {samples.length === 0 ? (
        <div className="card">
          <Empty icon={<Tags size={22} />} title="No label designs yet" action={<Link to="/app/samples/new" className="btn primary"><Plus size={16} /> Create a design</Link>}>
            A design is a reusable layout — product name, MRP, barcode and more — that you fill from a spreadsheet.
          </Empty>
        </div>
      ) : (
        <div className="grid g4">
          {samples.slice(0, 4).map((s) => (
            <div key={s.id} className="card">
              <Link to={`/app/samples/${s.id}`} className="sample-thumb" style={{ textDecoration: 'none' }}>
                <div className="label-shadow"><LabelPreview width={s.width} height={s.height} fields={s.fields} row={SAMPLE_ROW} scale={fitScale(s.width, s.height, 200, 130)} /></div>
              </Link>
              <div className="card-pad row between" style={{ padding: 14 }}>
                <div className="grow"><div className="strong truncate">{s.name}</div><div className="tiny subtle">Edited {ago(s.updatedAt)}</div></div>
                <Link to={`/app/print/${s.id}`} className="btn sm icon" title="Print"><Printer size={15} /></Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {prints.length > 0 && (
        <>
          <h2 className="mt-lg" style={{ marginBottom: 12 }}>Recent print runs</h2>
          <div className="card table-wrap">
            <table className="table">
              <thead><tr><th>Design</th><th className="num">Labels</th><th>When</th><th /></tr></thead>
              <tbody>
                {prints.slice(0, 5).map((p) => (
                  <tr key={p.id}>
                    <td className="strong">{p.sampleName}</td>
                    <td className="num">{num(p.labelCount)}</td>
                    <td className="muted">{ago(p.createdAt)}</td>
                    <td className="right">{p.sampleId && samples.some((s) => s.id === p.sampleId) && <Link to={`/app/print/${p.sampleId}`} className="btn sm ghost">Print again</Link>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Page>
  );
}
