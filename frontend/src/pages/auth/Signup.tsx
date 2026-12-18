import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../lib/auth';
import { Alert, Button, Field } from '../../components/ui';
import { AuthShell } from './AuthShell';

export function Signup() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [f, setF] = useState({ name: '', email: '', phone: '', organization: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  if (!auth.loading && auth.role) return <Navigate to={auth.role === 'admin' ? '/admin' : '/app'} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (f.password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    setBusy(true);
    setError('');
    try {
      await auth.signup({ ...f, organization: f.organization || undefined });
      navigate('/app?welcome=1', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const strength = Math.min(4, [/.{8,}/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(f.password)).length);

  return (
    <AuthShell>
      <form className="stack lg" onSubmit={submit}>
        <div>
          <h2>Create your account</h2>
          <p className="muted" style={{ marginTop: 6 }}>Start designing labels in under a minute.</p>
        </div>
        {error && <Alert tone="danger">{error}</Alert>}
        <div className="grid g2">
          <Field label="Full name"><input className="input" required autoFocus value={f.name} onChange={set('name')} autoComplete="name" /></Field>
          <Field label="Phone"><input className="input" required value={f.phone} onChange={set('phone')} placeholder="+977 98…" autoComplete="tel" /></Field>
        </div>
        <Field label="Work email"><input className="input" type="email" required value={f.email} onChange={set('email')} autoComplete="email" /></Field>
        <Field label="Business name" hint="Optional"><input className="input" value={f.organization} onChange={set('organization')} autoComplete="organization" /></Field>
        <Field label="Password" hint="At least 8 characters">
          <input className="input" type="password" required value={f.password} onChange={set('password')} autoComplete="new-password" />
          {f.password && (
            <div className="row" style={{ gap: 4, marginTop: 2 }}>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} style={{ flex: 1, height: 4, borderRadius: 4, background: i < strength ? (strength >= 3 ? 'var(--accent)' : 'var(--warn)') : 'var(--border)' }} />
              ))}
            </div>
          )}
        </Field>
        <Button variant="primary" size="lg" block loading={busy} type="submit">Create account</Button>
        <p className="small muted center">Already have an account? <Link to="/login" className="strong">Sign in</Link></p>
      </form>
    </AuthShell>
  );
}
