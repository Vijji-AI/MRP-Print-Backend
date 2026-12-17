import { useState, type FormEvent } from 'react';
import { KeyRound, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { initials } from '../../lib/format';
import type { Admin } from '../../lib/types';
import { Page } from '../../components/Layout';
import { ResetPasswordModal } from './CustomerDetail';
import { Alert, Badge, Button, ErrorState, Field, Modal, PageHead, PageLoader, useConfirm, useLoad, useToast } from '../../components/ui';

export function AdminsPage() {
  const { admin } = useAuth();
  const { data, error, loading, reload } = useLoad(() => api.admin.admins());
  const [creating, setCreating] = useState(false);
  const [resetting, setResetting] = useState<Admin | null>(null);
  const toast = useToast();
  const confirm = useConfirm();
  const isSuper = admin?.isSuperAdmin;

  async function del(a: Admin) {
    if (!(await confirm({ title: `Remove ${a.name}?`, body: 'They will lose access to the admin console immediately on next sign-in.', confirmText: 'Remove admin', danger: true }))) return;
    try { await api.admin.deleteAdmin(a.id); toast.success('Admin removed'); await reload(); } catch (e) { toast.error(e); }
  }

  if (loading && !data) return <PageLoader />;
  if (error) return <Page><ErrorState error={error} onRetry={reload} /></Page>;

  return (
    <Page>
      <PageHead title="Admin users" sub="People who can access this console." actions={<Button variant="primary" onClick={() => setCreating(true)}><Plus size={16} /> Add admin</Button>} />
      {!isSuper && <div style={{ marginBottom: 16 }}><Alert tone="info">Only the super admin can reset other admins’ passwords.</Alert></div>}
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th>Admin</th><th>Role</th><th className="right">Actions</th></tr></thead>
          <tbody>{data!.map((a) => (
            <tr key={a.id}>
              <td><div className="row"><span className="avatar">{initials(a.name)}</span><div><div className="strong">{a.name} {a.id === admin?.id && <span className="subtle small">(you)</span>}</div><div className="tiny subtle">{a.email}</div></div></div></td>
              <td>{a.isSuperAdmin ? <Badge tone="blue"><ShieldCheck size={12} /> Super admin</Badge> : <Badge>Admin</Badge>}</td>
              <td className="right nowrap">
                {isSuper && <Button size="sm" variant="ghost" onClick={() => setResetting(a)}><KeyRound size={14} /> Reset password</Button>}
                {!a.isSuperAdmin && a.id !== admin?.id && <Button size="sm" variant="ghost" onClick={() => del(a)}><Trash2 size={14} /></Button>}
              </td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <CreateAdmin open={creating} onClose={() => setCreating(false)} onDone={() => { setCreating(false); void reload(); }} />
      <ResetPasswordModal open={!!resetting} name={resetting?.name ?? ''} onClose={() => setResetting(null)} onSubmit={(pw) => api.admin.resetAdminPassword(resetting!.id, pw)} />
    </Page>
  );
}

function CreateAdmin({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try { await api.admin.createAdmin(f); toast.success('Admin added'); setF({ name: '', email: '', password: '' }); onDone(); }
    catch (err) { toast.error(err); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title="Add admin" footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" type="submit" form="new-admin" loading={busy}>Add admin</Button></>}>
      <form id="new-admin" className="stack" onSubmit={submit}>
        <Field label="Name"><input className="input" required autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email"><input className="input" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Password" hint="Min 6 characters"><input className="input" type="password" required minLength={6} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      </form>
    </Modal>
  );
}
