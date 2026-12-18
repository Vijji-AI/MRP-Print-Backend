import { useState } from 'react';
import { CalendarClock, Check, CreditCard, Receipt, ShieldCheck } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { date, dateTime, daysUntil, npr } from '../../lib/format';
import { PLANS, PLAN_FEATURES, type Plan } from '../../lib/plans';
import type { Customer, PaymentMethod } from '../../lib/types';
import { Page } from '../../components/Layout';
import { Alert, Badge, Button, Empty, MethodBadge, Modal, PageHead, PayBadge, SubBadge, useLoad, useToast } from '../../components/ui';

export function BillingPage() {
  const { customer, setCustomer } = useAuth();
  const toast = useToast();
  const { data: payments, reload } = useLoad(() => api.payments.list());
  const [plan, setPlan] = useState<Plan>(PLANS.find((p) => p.popular) ?? PLANS[0]!);
  const [method, setMethod] = useState<PaymentMethod>('khalti');
  const [checkout, setCheckout] = useState(false);
  const [paying, setPaying] = useState(false);
  const c = customer!;
  const days = daysUntil(c.subscriptionUntil);
  const pending = (payments ?? []).filter((p) => p.status === 'pending');

  async function pay() {
    setPaying(true);
    try {
      await api.payments.create({ amount: plan.amount, method, planMonths: plan.months });
      const me = await api.auth.me();
      setCustomer(me.user as Customer);
      await reload();
      setCheckout(false);
      toast.success('Payment submitted — your plan is active while we verify it.');
    } catch (e) { toast.error(e); } finally { setPaying(false); }
  }

  return (
    <Page>
      <PageHead title="Billing" sub="Your plan, payments and receipts." />

      <div className="card card-pad row wrap" style={{ gap: 20, marginBottom: 24 }}>
        <span className="stat-icon" style={{ width: 44, height: 44 }}><CalendarClock size={20} /></span>
        <div className="grow">
          <div className="row" style={{ gap: 10 }}><h2>Subscription</h2><SubBadge status={c.subscriptionStatus} /></div>
          <p className="muted small" style={{ marginTop: 4 }}>
            {c.subscriptionStatus === 'active' && c.subscriptionUntil
              ? <>Active until <strong>{date(c.subscriptionUntil)}</strong>{days !== null && ` · ${days} day${days === 1 ? '' : 's'} left`}. Buying again extends your current period.</>
              : c.subscriptionStatus === 'expired' ? <>Expired on {date(c.subscriptionUntil)}. Renew to keep printing.</>
              : 'No active plan. Choose one below to start printing.'}
          </p>
        </div>
      </div>

      {pending.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <Alert tone="info" title={`${pending.length} payment${pending.length > 1 ? 's' : ''} awaiting verification`}>
            An admin will verify shortly. Your plan is already active in the meantime.
          </Alert>
        </div>
      )}

      <h2 style={{ marginBottom: 12 }}>Choose a plan</h2>
      <div className="grid g3">
        {PLANS.map((p) => (
          <div key={p.id} className={`card plan ${plan.id === p.id ? 'on' : ''}`} onClick={() => setPlan(p)} role="radio" aria-checked={plan.id === p.id} tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setPlan(p); }}>
            {p.popular && <span className="tag"><Badge tone="green">Most popular</Badge></span>}
            <div><h3>{p.name}</h3><p className="small muted">{p.tagline}</p></div>
            <div className="plan-price">{npr(p.amount)} <small>/ {p.months === 1 ? 'month' : `${p.months} months`}</small></div>
            <div className="small subtle">{npr(Math.round(p.amount / p.months))} per month</div>
            <div className="stack sm">
              {PLAN_FEATURES.map((f) => <div key={f} className="row small"><Check size={15} style={{ color: 'var(--accent)' }} />{f}</div>)}
            </div>
            <Button variant={plan.id === p.id ? 'primary' : 'default'} block onClick={(e) => { e.stopPropagation(); setPlan(p); setCheckout(true); }}>
              {c.subscriptionStatus === 'active' ? 'Extend' : 'Get'} {p.name.toLowerCase()}
            </Button>
          </div>
        ))}
      </div>

      <h2 className="mt-lg" style={{ marginBottom: 12 }}>Payment history</h2>
      <div className="card table-wrap">
        {!payments?.length ? (
          <Empty icon={<Receipt size={22} />} title="No payments yet">Your receipts will appear here.</Empty>
        ) : (
          <table className="table">
            <thead><tr><th>Date</th><th>Plan</th><th>Method</th><th>Reference</th><th className="num">Amount</th><th>Status</th></tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="muted nowrap">{dateTime(p.createdAt)}</td>
                  <td>{p.planMonths} month{p.planMonths > 1 ? 's' : ''}</td>
                  <td><MethodBadge method={p.method} /></td>
                  <td><code className="small">{p.txnRef}</code></td>
                  <td className="num strong">{npr(p.amount)}</td>
                  <td><PayBadge status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal open={checkout} onClose={() => !paying && setCheckout(false)} title="Checkout" sub={`${plan.name} plan · ${plan.months} month${plan.months > 1 ? 's' : ''}`}
        footer={<>
          <Button onClick={() => setCheckout(false)} disabled={paying}>Cancel</Button>
          <Button variant="primary" loading={paying} onClick={pay}><CreditCard size={16} /> Pay {npr(plan.amount)}</Button>
        </>}>
        <div className="stack">
          <span className="label">Pay with</span>
          <div className="row" style={{ gap: 10 }}>
            {(['khalti', 'esewa'] as const).map((m) => (
              <button key={m} type="button" className={`pay-method ${method === m ? 'on' : ''}`} onClick={() => setMethod(m)}>
                <span className="pay-logo" style={{ background: m === 'khalti' ? '#5c2d91' : '#60bb46' }}>{m === 'khalti' ? 'K' : 'e'}</span>
                <div><div className="strong">{m === 'khalti' ? 'Khalti' : 'eSewa'}</div><div className="tiny subtle">Digital wallet</div></div>
              </button>
            ))}
          </div>
          <div className="card" style={{ background: 'var(--surface-2)', padding: 14 }}>
            <div className="row between small"><span className="muted">{plan.name} plan</span><span>{npr(plan.amount)}</span></div>
            <div className="row between small"><span className="muted">New expiry</span><span>{date(newExpiry(c, plan.months))}</span></div>
            <hr className="hr" style={{ margin: '10px 0' }} />
            <div className="row between"><span className="strong">Total</span><span className="strong">{npr(plan.amount)}</span></div>
          </div>
          <p className="tiny subtle row" style={{ alignItems: 'flex-start' }}><ShieldCheck size={14} style={{ flexShrink: 0, marginTop: 2 }} /> Demo checkout — no money is charged yet. Live Khalti / eSewa gateways plug in here. Payments are verified by an admin.</p>
        </div>
      </Modal>
    </Page>
  );
}

function newExpiry(c: Customer, months: number) {
  const start = c.subscriptionUntil && new Date(c.subscriptionUntil) > new Date() ? new Date(c.subscriptionUntil) : new Date();
  start.setMonth(start.getMonth() + months);
  return start.toISOString();
}
