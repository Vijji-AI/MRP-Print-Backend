import type { PrintRun } from '../lib/types';
import { num } from '../lib/format';

/** Simple daily bar chart of labels printed. Pure CSS — no chart lib. */
export function ActivityChart({ runs, days = 14 }: { runs: PrintRun[]; days?: number }) {
  const buckets: { key: string; label: string; total: number }[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    buckets.push({ key: d.toDateString(), label: d.toLocaleDateString(undefined, { day: 'numeric', month: days > 10 ? undefined : 'short' }), total: 0 });
  }
  for (const r of runs) {
    const d = new Date(r.createdAt);
    d.setHours(0, 0, 0, 0);
    const b = buckets.find((x) => x.key === d.toDateString());
    if (b) b.total += r.labelCount;
  }
  const max = Math.max(1, ...buckets.map((b) => b.total));
  const sum = buckets.reduce((s, b) => s + b.total, 0);
  return (
    <div>
      <div className="row" style={{ alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontSize: 22, fontWeight: 650 }}>{num(sum)}</span>
        <span className="subtle small">labels in {days} days</span>
      </div>
      <div className="bars">
        {buckets.map((b) => (
          <div key={b.key} className={`bar ${b.total === 0 ? 'zero' : ''}`} style={{ height: `${(b.total / max) * 100}%` }} title={`${b.label}: ${num(b.total)} labels`} />
        ))}
      </div>
      <div className="bars-axis">{buckets.map((b, i) => <span key={b.key}>{i % 2 === 0 ? b.label : ''}</span>)}</div>
    </div>
  );
}
