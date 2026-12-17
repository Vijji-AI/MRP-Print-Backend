import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileClock, Printer, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { dateTime, num } from '../../lib/format';
import { exportRows } from '../../lib/excel';
import { Page } from '../../components/Layout';
import { ActivityChart } from '../../components/ActivityChart';
import { Button, Empty, ErrorState, PageHead, PageLoader, Segmented, Stat, useLoad } from '../../components/ui';
import { Layers } from 'lucide-react';

export function HistoryPage() {
  const { data, error, loading, reload } = useLoad(async () => {
    const [prints, samples] = await Promise.all([api.prints.list(), api.samples.list()]);
    return { prints, sampleIds: new Set(samples.map((s) => s.id)) };
  });
  const [q, setQ] = useState('');
  const [range, setRange] = useState<'7' | '30' | 'all'>('30');

  const list = useMemo(() => {
    const cutoff = range === 'all' ? 0 : Date.now() - +range * 86_400_000;
    return (data?.prints ?? []).filter((p) => new Date(p.createdAt).getTime() >= cutoff && p.sampleName.toLowerCase().includes(q.toLowerCase()));
  }, [data, q, range]);

  if (loading && !data) return <PageLoader />;
  if (error) return <Page><ErrorState error={error} onRetry={reload} /></Page>;
  const total = list.reduce((s, p) => s + p.labelCount, 0);

  return (
    <Page>
      <PageHead title="Print history" sub="Every print run you’ve recorded (latest 100)."
        actions={<Button onClick={() => exportRows('print-history.xlsx', list.map((p) => ({ Design: p.sampleName, Labels: p.labelCount, Date: dateTime(p.createdAt) })))} disabled={!list.length}><Download size={16} /> Export</Button>} />
      <div className="grid g3" style={{ marginBottom: 16 }}>
        <Stat icon={<Printer size={15} />} label="Labels in range" value={num(total)} />
        <Stat icon={<Layers size={15} />} label="Print runs" value={num(list.length)} />
        <Stat icon={<FileClock size={15} />} label="Avg. labels / run" value={list.length ? num(Math.round(total / list.length)) : '—'} />
      </div>
      <div className="card card-pad" style={{ marginBottom: 16 }}><ActivityChart runs={data!.prints} days={30} /></div>
      <div className="row wrap between" style={{ marginBottom: 12, gap: 12 }}>
        <div className="input-group" style={{ width: 280, maxWidth: '100%' }}><Search size={15} /><input className="input" placeholder="Filter by design…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Segmented value={range} onChange={setRange} options={[{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: 'all', label: 'All' }]} />
      </div>
      <div className="card table-wrap">
        {list.length === 0 ? (
          <Empty icon={<FileClock size={22} />} title="No print runs here" action={<Link to="/app/print" className="btn primary"><Printer size={16} /> Print labels</Link>}>
            Runs show up here after you print.
          </Empty>
        ) : (
          <table className="table">
            <thead><tr><th>Design</th><th className="num">Labels</th><th>Printed</th><th /></tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td className="strong">{p.sampleName}</td>
                  <td className="num">{num(p.labelCount)}</td>
                  <td className="muted">{dateTime(p.createdAt)}</td>
                  <td className="right">{p.sampleId && data!.sampleIds.has(p.sampleId) && <Link className="btn sm ghost" to={`/app/print/${p.sampleId}`}><Printer size={14} /> Again</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Page>
  );
}
