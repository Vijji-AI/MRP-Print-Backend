import {
  createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState,
  type ButtonHTMLAttributes, type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import type { PaymentStatus, SubscriptionStatus } from '../lib/types';

/* ---------- Button ---------- */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'accent' | 'danger' | 'danger-solid' | 'ghost' | 'default';
  size?: 'sm' | 'lg';
  icon?: boolean;
  loading?: boolean;
  block?: boolean;
};
export function Button({ variant = 'default', size, icon, loading, block, className = '', children, disabled, ...rest }: BtnProps) {
  const cls = ['btn', variant !== 'default' && variant, size, icon && 'icon', block && 'block', className].filter(Boolean).join(' ');
  return (
    <button className={cls} disabled={disabled || loading} {...rest}>
      {loading && <span className="spinner sm" />}
      {children}
    </button>
  );
}

/* ---------- Form field ---------- */
export function Field({ label, hint, error, children, className = '' }: { label?: ReactNode; hint?: ReactNode; error?: string; children: ReactNode; className?: string }) {
  // Link <label> to the first form control inside, whatever wrapper it sits in.
  const autoId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [forId, setForId] = useState<string | undefined>();
  useLayoutEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('input:not([type=checkbox]):not([type=radio]):not([type=range]), select, textarea');
    if (!el) return;
    if (!el.id) el.id = autoId;
    setForId(el.id);
  });
  return (
    <div className={`field ${className}`} ref={ref}>
      {label && <label htmlFor={forId}>{label}</label>}
      {children}
      {error ? <span className="error">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

/* ---------- Badges ---------- */
export function Badge({ tone, dot, children }: { tone?: 'green' | 'amber' | 'red' | 'blue' | 'outline'; dot?: boolean; children: ReactNode }) {
  return <span className={`badge ${tone ?? ''}`}>{dot && <span className="dot" />}{children}</span>;
}
export function SubBadge({ status }: { status: SubscriptionStatus }) {
  const map = { active: ['green', 'Active'], expired: ['red', 'Expired'], inactive: ['outline', 'Inactive'] } as const;
  const [tone, text] = map[status];
  return <Badge tone={tone} dot>{text}</Badge>;
}
export function PayBadge({ status }: { status: PaymentStatus }) {
  const map = { verified: ['green', 'Verified'], pending: ['amber', 'Pending'], rejected: ['red', 'Rejected'] } as const;
  const [tone, text] = map[status];
  return <Badge tone={tone} dot>{text}</Badge>;
}
export function MethodBadge({ method }: { method: string }) {
  const color = method === 'khalti' ? '#5c2d91' : '#60bb46';
  return (
    <span className="row" style={{ gap: 6 }}>
      <span style={{ width: 8, height: 8, borderRadius: 2, background: color }} />
      <span style={{ textTransform: 'capitalize' }}>{method === 'esewa' ? 'eSewa' : 'Khalti'}</span>
    </span>
  );
}

/* ---------- Misc ---------- */
export const Spinner = ({ sm }: { sm?: boolean }) => <span className={`spinner ${sm ? 'sm' : ''}`} />;
export const PageLoader = () => <div className="center-screen"><Spinner /></div>;

export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      {icon && <div className="empty-icon">{icon}</div>}
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Stat({ icon, label, value, foot }: { icon: ReactNode; label: string; value: ReactNode; foot?: ReactNode }) {
  return (
    <div className="card stat">
      <div className="stat-label"><span className="stat-icon">{icon}</span>{label}</div>
      <div className="stat-value">{value}</div>
      {foot && <div className="stat-foot">{foot}</div>}
    </div>
  );
}

export function Alert({ tone = 'info', title, children, action }: { tone?: 'info' | 'warn' | 'danger' | 'success'; title?: ReactNode; children?: ReactNode; action?: ReactNode }) {
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'danger' ? XCircle : tone === 'warn' ? AlertTriangle : Info;
  return (
    <div className={`alert ${tone}`}>
      <Icon size={18} />
      <div className="grow">{title && <strong>{title}</strong>}{children}</div>
      {action}
    </div>
  );
}

export function PageHead({ title, sub, actions, crumbs }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; crumbs?: ReactNode }) {
  return (
    <>
      {crumbs && <div className="crumbs">{crumbs}</div>}
      <div className="page-head">
        <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
        {actions && <div className="page-actions">{actions}</div>}
      </div>
    </>
  );
}

export function Segmented<T extends string>({ value, onChange, options, size }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; size?: 'sm' }) {
  return (
    <div className={`segmented ${size ?? ''}`} role="tablist">
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={value === o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Progress({ value, max, tone }: { value: number; max: number; tone?: 'green' | 'amber' | 'red' }) {
  const pct = max <= 0 ? 100 : Math.min(100, Math.round((value / max) * 100));
  const auto = tone ?? (pct >= 100 ? 'red' : pct >= 80 ? 'amber' : undefined);
  return <div className={`progress ${auto ?? ''}`}><div style={{ width: `${pct}%` }} /></div>;
}

/* ---------- Modal ---------- */
export function Modal({ open, onClose, title, sub, size, children, footer }: {
  open: boolean; onClose: () => void; title: ReactNode; sub?: ReactNode; size?: 'lg' | 'xl'; children: ReactNode; footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal ${size ?? ''}`} role="dialog" aria-modal="true">
        <div className="modal-head">
          <div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
          <Button variant="ghost" icon size="sm" onClick={onClose} aria-label="Close"><X size={16} /></Button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Toasts ---------- */
type Toast = { id: number; kind: 'success' | 'error' | 'info'; text: string };
const ToastCtx = createContext<{ push: (kind: Toast['kind'], text: string) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const seq = useRef(0);
  const push = useCallback((kind: Toast['kind'], text: string) => {
    const id = ++seq.current;
    setItems((l) => [...l, { id, kind, text }]);
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== id)), kind === 'error' ? 6000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={{ push }}>
      {children}
      {createPortal(
        <div className="toasts" aria-live="polite">
          {items.map((t) => (
            <div key={t.id} className={`toast ${t.kind}`}>
              {t.kind === 'success' ? <CheckCircle2 size={17} /> : t.kind === 'error' ? <XCircle size={17} /> : <Info size={17} />}
              <span className="grow">{t.text}</span>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const c = useContext(ToastCtx);
  if (!c) throw new Error('useToast outside ToastProvider');
  return {
    success: (t: string) => c.push('success', t),
    error: (e: unknown) => c.push('error', e instanceof Error ? e.message : String(e)),
    info: (t: string) => c.push('info', t),
  };
}

/* ---------- Confirm dialog ---------- */
type ConfirmOpts = { title: string; body?: ReactNode; confirmText?: string; danger?: boolean };
const ConfirmCtx = createContext<((o: ConfirmOpts) => Promise<boolean>) | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setState({ ...o, resolve })), []);
  const close = (v: boolean) => { state?.resolve(v); setState(null); };
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <Modal open={!!state} onClose={() => close(false)} title={state?.title ?? ''}
        footer={<>
          <Button onClick={() => close(false)}>Cancel</Button>
          <Button variant={state?.danger ? 'danger-solid' : 'primary'} onClick={() => close(true)} autoFocus>{state?.confirmText ?? 'Confirm'}</Button>
        </>}>
        <div className="muted">{state?.body}</div>
      </Modal>
    </ConfirmCtx.Provider>
  );
}
export function useConfirm() {
  const c = useContext(ConfirmCtx);
  if (!c) throw new Error('useConfirm outside ConfirmProvider');
  return c;
}

/* ---------- Data hook ---------- */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await fnRef.current());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void reload(); }, deps);
  return { data, error, loading, reload, setData };
}

export function ErrorState({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div className="card card-pad">
      <Alert tone="danger" title="Something went wrong" action={onRetry && <Button size="sm" onClick={onRetry}>Retry</Button>}>{error}</Alert>
    </div>
  );
}
