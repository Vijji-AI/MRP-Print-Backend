import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../lib/auth';
import { Alert, Button, Field } from '../../components/ui';
import { AuthShell } from './AuthShell';

export function Login({ admin }: { admin?: boolean }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!auth.loading && auth.role) return <Navigate to={auth.role === 'admin' ? '/admin' : '/app'} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const role = await auth.login(email.trim(), password, admin);
      const from = loc.state?.from;
      navigate(from && from.startsWith(role === 'admin' ? '/admin' : '/app') ? from : role === 'admin' ? '/admin' : '/app', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <form className="stack lg" onSubmit={submit}>
        <div>
          {admin && <div className="badge blue" style={{ marginBottom: 12 }}><ShieldCheck size={13} /> Admin console</div>}
          <h2>{admin ? 'Admin sign in' : 'Welcome back'}</h2>
          <p className="muted" style={{ marginTop: 6 }}>{admin ? 'Manage customers, payments and label designs.' : 'Sign in to design and print your labels.'}</p>
        </div>
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Email">
          <div className="input-group">
            <Mail size={16} />
            <input className="input" type="email" autoComplete="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" />
          </div>
        </Field>
        <Field label="Password">
          <div className="input-group">
            <Lock size={16} />
            <input className="input has-suffix" type={show ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            <button type="button" className="btn ghost icon sm" style={{ position: 'absolute', right: 3 }} onClick={() => setShow((s) => !s)} aria-label="Show password">
              {show ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </Field>
        <Button variant="primary" size="lg" block loading={busy} type="submit">Sign in</Button>
        {admin ? (
          <p className="small muted center">Not an admin? <Link to="/login" className="strong">Customer sign in</Link></p>
        ) : (
          <div className="stack sm center small muted">
            <p>New to PrintMRP? <Link to="/signup" className="strong">Create an account</Link></p>
            <p className="subtle">Forgot your password? Ask your admin to reset it.</p>
            <p><Link to="/admin/login" className="subtle">Admin sign in →</Link></p>
          </div>
        )}
      </form>
    </AuthShell>
  );
}
