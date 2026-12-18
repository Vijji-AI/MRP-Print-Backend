import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3, Boxes, CreditCard, FileClock, LayoutDashboard, LayoutTemplate, LogOut, Menu, Moon, Package,
  Plug, Printer, Search, Settings, ShieldCheck, Sparkles, Sun, Tags, Users, UsersRound,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { initials } from '../lib/format';
import { Badge } from './ui';
import { CommandPalette, type Command } from './CommandPalette';

export interface NavItem { to: string; label: string; icon: ReactNode; soon?: boolean; end?: boolean }
export interface NavGroup { title?: string; items: NavItem[] }

// Nav is data-driven: adding a module later is one entry here + one route.
// Items flagged `soon` render as a disabled roadmap hint.
const CUSTOMER_NAV: NavGroup[] = [
  { items: [
    { to: '/app', label: 'Dashboard', icon: <LayoutDashboard size={17} />, end: true },
    { to: '/app/print', label: 'Print labels', icon: <Printer size={17} /> },
    { to: '/app/samples', label: 'Label designs', icon: <Tags size={17} /> },
    { to: '/app/history', label: 'Print history', icon: <FileClock size={17} /> },
  ] },
  { title: 'Account', items: [
    { to: '/app/billing', label: 'Billing', icon: <CreditCard size={17} /> },
    { to: '/app/settings', label: 'Settings', icon: <Settings size={17} /> },
  ] },
  { title: 'Coming soon', items: [
    { to: '#products', label: 'Product catalog', icon: <Package size={17} />, soon: true },
    { to: '#templates', label: 'Template gallery', icon: <LayoutTemplate size={17} />, soon: true },
    { to: '#team', label: 'Team members', icon: <UsersRound size={17} />, soon: true },
  ] },
];

const ADMIN_NAV: NavGroup[] = [
  { items: [
    { to: '/admin', label: 'Overview', icon: <LayoutDashboard size={17} />, end: true },
    { to: '/admin/customers', label: 'Customers', icon: <Users size={17} /> },
    { to: '/admin/payments', label: 'Payments', icon: <CreditCard size={17} /> },
    { to: '/admin/samples', label: 'Label designs', icon: <Tags size={17} /> },
    { to: '/admin/prints', label: 'Print activity', icon: <BarChart3 size={17} /> },
  ] },
  { title: 'System', items: [
    { to: '/admin/admins', label: 'Admin users', icon: <ShieldCheck size={17} /> },
  ] },
  { title: 'Coming soon', items: [
    { to: '#plans', label: 'Plans & pricing', icon: <Boxes size={17} />, soon: true },
    { to: '#integrations', label: 'Integrations', icon: <Plug size={17} />, soon: true },
  ] },
];

// Theme lives on <html data-theme>; a tiny external store keeps every
// consumer (top bar, settings page) in sync.
const themeListeners = new Set<() => void>();
const readTheme = () => document.documentElement.dataset.theme ?? 'light';
function setThemeGlobal(t: string) {
  document.documentElement.dataset.theme = t;
  localStorage.setItem('pm_theme', t);
  themeListeners.forEach((l) => l());
}
export function useTheme() {
  const theme = useSyncExternalStore((cb) => { themeListeners.add(cb); return () => themeListeners.delete(cb); }, readTheme);
  return { theme, toggle: () => setThemeGlobal(readTheme() === 'dark' ? 'light' : 'dark') };
}

export function Brand({ sub }: { sub?: string }) {
  return (
    <div className="sidebar-brand">
      <span className="brand-mark"><Printer size={16} /></span>
      <div>PrintMRP{sub && <span className="brand-sub">{sub}</span>}</div>
    </div>
  );
}

export function AppLayout({ variant }: { variant: 'customer' | 'admin' }) {
  const { user, logout } = useAuth();
  const nav = variant === 'admin' ? ADMIN_NAV : CUSTOMER_NAV;
  const { theme, toggle } = useTheme();
  const [open, setOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const loc = useLocation();
  const navigate = useNavigate();

  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const commands = useMemo<Command[]>(() => {
    const go = nav.flatMap((g) => g.items.filter((i) => !i.soon)).map((i) => ({
      id: i.to, group: 'Go to', label: i.label, icon: i.icon, run: () => navigate(i.to),
    }));
    const actions: Command[] = variant === 'admin'
      ? [
        { id: 'new-cust', group: 'Actions', label: 'Add customer', icon: <Users size={17} />, run: () => navigate('/admin/customers?new=1') },
        { id: 'ai', group: 'Actions', label: 'Generate design from label photo (AI)', icon: <Sparkles size={17} />, run: () => navigate('/admin/samples?ai=1') },
      ]
      : [
        { id: 'new-sample', group: 'Actions', label: 'New label design', icon: <Tags size={17} />, run: () => navigate('/app/samples/new') },
        { id: 'print', group: 'Actions', label: 'Start a print run', icon: <Printer size={17} />, run: () => navigate('/app/print') },
      ];
    return [...actions, ...go, {
      id: 'theme', group: 'Preferences', label: `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`,
      icon: theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />, run: toggle,
    }];
  }, [nav, variant, navigate, theme, toggle]);

  return (
    <div className="app">
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <Brand sub={variant === 'admin' ? 'Admin console' : 'Label studio'} />
        <nav className="nav">
          {nav.map((g, gi) => (
            <div key={gi} className="stack sm" style={{ gap: 1 }}>
              {g.title && <div className="nav-section">{g.title}</div>}
              {g.items.map((i) => i.soon ? (
                <span key={i.to} className="nav-link disabled" title="On the roadmap">
                  {i.icon}{i.label}<span className="count"><Badge tone="outline">Soon</Badge></span>
                </span>
              ) : (
                <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                  {i.icon}{i.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="row" style={{ gap: 10 }}>
            <span className="avatar">{initials(user?.name ?? '')}</span>
            <div className="grow">
              <div className="strong truncate small">{user?.name}</div>
              <div className="subtle tiny truncate">{user?.email}</div>
            </div>
            <button className="btn ghost icon sm" title="Sign out" onClick={async () => { await logout(); navigate('/login'); }}>
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button className="btn ghost icon mobile-only" onClick={() => setOpen(true)} aria-label="Menu"><Menu size={18} /></button>
          <button className="search-trigger" onClick={() => setPalette(true)}>
            <Search size={15} /><span className="search-text">Search or jump to…</span><span className="kbd">Ctrl K</span>
          </button>
          <div className="grow" />
          <button className="btn ghost icon" onClick={toggle} title="Toggle theme" aria-label="Toggle theme">
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
        </header>
        <Outlet />
      </div>

      {palette && <CommandPalette commands={commands} onClose={() => setPalette(false)} />}
    </div>
  );
}

export function Page({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return <main className={`content ${wide ? 'wide' : ''}`}>{children}</main>;
}
