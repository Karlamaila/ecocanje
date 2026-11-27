import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3, Bell, BookOpen, ClipboardList, Gift, Home, LayoutDashboard, LogOut, Map, Menu, Package, QrCode,
  ScanLine, Settings2, Store, Ticket, UserCog, Users, WifiOff, X, MapPin
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useOnline } from '@/lib/useAsync';
import { api } from '@/lib/api';
import type { AppNotification, Role } from '@/lib/types';
import { fmtDateTime } from '@/lib/format';
import { Spinner, cx } from '@/components/ui';

export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill={light ? '#FFFFFF' : '#17352A'} />
        <path d="M10 18.5a6 6 0 0 0 10.6 3.4M22 13.5A6 6 0 0 0 11.4 10.1" fill="none" stroke="#C2EA6A" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M20.2 18.8l.6 3.3 3.2-1M11.8 13.2l-.6-3.3-3.2 1" fill="none" stroke="#C2EA6A" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {!compact && <span className={cx('text-[17px] font-semibold tracking-tight', light ? 'text-white' : 'text-brand-900')}>EcoCanje</span>}
    </span>
  );
}

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div role="status" className="sticky top-0 z-[900] flex items-center justify-center gap-2 bg-amber-100 px-4 py-2 text-xs font-medium text-amber-900">
      <WifiOff className="h-3.5 w-3.5" /> Sin conexión. Puedes consultar la información guardada, pero las entregas y canjes requieren internet.
    </div>
  );
}

// ---------------- Navegación pública
export function PublicNav() {
  const { session } = useAuth();
  const [open, setOpen] = useState(false);
  const links = [
    { to: '/#como-funciona', label: 'Cómo funciona' },
    { to: '/mapa', label: 'Puntos de recolección' },
    { to: '/guia', label: '¿Qué hago con esto?' },
    { to: '/#aliados', label: 'Comercios aliados' }
  ];
  return (
    <header className="sticky top-0 z-[800] border-b border-line/70 bg-canvas/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" aria-label="EcoCanje, inicio"><Logo /></Link>
        <nav className="hidden items-center gap-7 text-sm text-muted md:flex">
          {links.map((l) => <a key={l.to} href={l.to} className="hover:text-ink">{l.label}</a>)}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          {session ? (
            <Link to="/app" className="inline-flex h-10 items-center rounded-lg bg-brand-900 px-4 text-sm font-medium text-white hover:bg-brand-800">Ir a mi cuenta</Link>
          ) : (
            <>
              <Link to="/login" className="inline-flex h-10 items-center rounded-lg px-4 text-sm font-medium text-brand-900 hover:bg-brand-50">Iniciar sesión</Link>
              <Link to="/registro" className="inline-flex h-10 items-center rounded-lg bg-brand-900 px-4 text-sm font-medium text-white hover:bg-brand-800">Crear cuenta</Link>
            </>
          )}
        </div>
        <button className="rounded-md p-2 md:hidden" aria-label="Abrir menú" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      </div>
      {open && (
        <div className="border-t border-line bg-white px-4 py-3 md:hidden">
          {links.map((l) => <a key={l.to} href={l.to} onClick={() => setOpen(false)} className="block rounded-md px-2 py-2.5 text-sm text-ink">{l.label}</a>)}
          <div className="mt-2 grid grid-cols-2 gap-2">
            {session ? <Link to="/app" className="col-span-2 rounded-lg bg-brand-900 py-2.5 text-center text-sm font-medium text-white">Ir a mi cuenta</Link> : <>
              <Link to="/login" className="rounded-lg border border-line py-2.5 text-center text-sm font-medium">Iniciar sesión</Link>
              <Link to="/registro" className="rounded-lg bg-brand-900 py-2.5 text-center text-sm font-medium text-white">Crear cuenta</Link>
            </>}
          </div>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted">Reciclaje responsable de aparatos electrónicos para la comunidad de la Universidad Iberoamericana.</p>
        </div>
        <div className="text-sm">
          <p className="font-medium text-ink">Proyecto académico</p>
          <p className="mt-2 text-muted">UNIBE · Formulación y Evaluación de Proyectos (II4440-01)<br />Grupo 5: Rosalía Robles, Sara Mendoza, Karla Báez y Luis Merejildo</p>
        </div>
        <div className="text-sm">
          <p className="font-medium text-ink">Explorar</p>
          <ul className="mt-2 space-y-1.5 text-muted">
            <li><Link to="/mapa" className="hover:text-ink">Puntos de recolección</Link></li>
            <li><Link to="/guia" className="hover:text-ink">Guía de reciclaje</Link></li>
            <li><Link to="/registro" className="hover:text-ink">Crear cuenta</Link></li>
          </ul>
        </div>
      </div>
      <p className="border-t border-line px-4 py-4 text-center text-xs text-muted">Los puntos, comercios y cifras marcados como «demo» son datos de demostración del proyecto.</p>
    </footer>
  );
}

export function PublicLayout() {
  return (
    <div className="min-h-screen bg-canvas">
      <OfflineBanner />
      <PublicNav />
      <Outlet />
      <Footer />
    </div>
  );
}

// ---------------- Guardas de rutas
export function RequireAuth({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { session, profile, loading } = useAuth();
  const loc = useLocation();
  if (loading || (session && !profile)) return <div className="min-h-screen bg-canvas"><Spinner /></div>;
  if (!session) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (profile && !profile.is_active) return <Navigate to="/cuenta-desactivada" replace />;
  if (roles && profile && !roles.includes(profile.role)) return <Navigate to="/app" replace />;
  return <>{children}</>;
}

// ---------------- Área privada
interface NavItem { to: string; label: string; icon: ReactNode; end?: boolean }
const I = 'h-[18px] w-[18px]';
const USER_NAV: NavItem[] = [
  { to: '/app', label: 'Inicio', icon: <Home className={I} />, end: true },
  { to: '/app/mapa', label: 'Mapa', icon: <Map className={I} /> },
  { to: '/app/entregar', label: 'Entregar', icon: <QrCode className={I} /> },
  { to: '/app/entregas', label: 'Mis entregas', icon: <Package className={I} /> },
  { to: '/app/recompensas', label: 'Recompensas', icon: <Gift className={I} /> },
  { to: '/app/guia', label: 'Guía', icon: <BookOpen className={I} /> }
];
const STAFF_NAV: NavItem[] = [
  { to: '/encargado', label: 'Panel del punto', icon: <LayoutDashboard className={I} />, end: true },
  { to: '/encargado/escanear', label: 'Escanear QR', icon: <ScanLine className={I} /> },
  { to: '/encargado/historial', label: 'Historial', icon: <ClipboardList className={I} /> }
];
const ADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'Resumen', icon: <LayoutDashboard className={I} />, end: true },
  { to: '/admin/usuarios', label: 'Usuarios', icon: <Users className={I} /> },
  { to: '/admin/puntos', label: 'Puntos', icon: <MapPin className={I} /> },
  { to: '/admin/encargados', label: 'Encargados', icon: <UserCog className={I} /> },
  { to: '/admin/comercios', label: 'Comercios', icon: <Store className={I} /> },
  { to: '/admin/cupones', label: 'Cupones', icon: <Ticket className={I} /> },
  { to: '/admin/entregas', label: 'Entregas', icon: <Package className={I} /> },
  { to: '/admin/aparatos', label: 'EcoPuntos por aparato', icon: <Settings2 className={I} /> },
  { to: '/admin/reportes', label: 'Reportes', icon: <BarChart3 className={I} /> }
];

function NotificationsBell() {
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  useEffect(() => { if (profile) api.notifications(profile.id).then(setItems).catch(() => undefined); }, [profile, open]);
  const unread = items.filter((n) => !n.is_read).length;
  return (
    <div className="relative">
      <button aria-label={`Notificaciones${unread ? `, ${unread} sin leer` : ''}`} className="relative rounded-lg p-2 text-muted hover:bg-white hover:text-ink"
        onClick={() => { setOpen(!open); if (!open && unread && profile) void api.markNotificationsRead(profile.id); }}>
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-lime-500 ring-2 ring-canvas" />}
      </button>
      {open && (
        <div className="absolute right-0 z-[950] mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-card border border-line bg-white shadow-lift">
          <p className="border-b border-line px-4 py-3 text-sm font-medium">Notificaciones</p>
          <ul className="max-h-80 divide-y divide-line overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">No tienes notificaciones.</li>}
            {items.map((n) => (
              <li key={n.id} className="px-4 py-3">
                <p className="text-sm font-medium text-ink">{n.title}</p>
                <p className="text-sm text-muted">{n.body}</p>
                <p className="mt-1 text-xs text-muted/80">{fmtDateTime(n.created_at)}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function AppShell() {
  const { profile, signOut } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [drawer, setDrawer] = useState(false);
  useEffect(() => setDrawer(false), [loc.pathname]);
  if (!profile) return null;

  const sections: { title?: string; items: NavItem[] }[] = [{ items: USER_NAV }];
  if (profile.role === 'encargado' || profile.role === 'admin') sections.push({ title: 'Encargado', items: STAFF_NAV });
  if (profile.role === 'admin') sections.push({ title: 'Administración', items: ADMIN_NAV });

  const roleLabel = { usuario: 'Usuario', encargado: 'Encargado', admin: 'Administrador' }[profile.role];
  const initials = `${profile.first_name[0] ?? ''}${profile.last_name[0] ?? ''}`.toUpperCase() || 'U';

  const sidebar = (
    <nav className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5"><Link to="/"><Logo /></Link></div>
      <div className="flex-1 space-y-6 overflow-y-auto px-3 py-2">
        {sections.map((s, i) => (
          <div key={i}>
            {s.title && <p className="mb-1.5 px-3 text-xs font-medium text-muted">{s.title}</p>}
            <ul className="space-y-0.5">
              {s.items.map((it) => (
                <li key={it.to}>
                  <NavLink to={it.to} end={it.end} className={({ isActive }) => cx(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                    isActive ? 'bg-brand-900 text-white' : 'text-muted hover:bg-white hover:text-ink')}>
                    {it.icon}{it.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line p-3">
        <Link to="/app/perfil" className="flex items-center gap-3 rounded-lg p-2 hover:bg-white">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-900">{initials}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-ink">{profile.first_name} {profile.last_name}</span>
            <span className="block text-xs text-muted">{roleLabel}</span>
          </span>
        </Link>
        <button onClick={async () => { await signOut(); nav('/'); }} className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted hover:bg-white hover:text-ink">
          <LogOut className={I} /> Cerrar sesión
        </button>
      </div>
    </nav>
  );

  const isStaffArea = loc.pathname.startsWith('/encargado');
  const centerTo = isStaffArea ? '/encargado/escanear' : '/app/entregar';
  const bottom = isStaffArea
    ? [{ ...STAFF_NAV[0], label: 'Panel' }, STAFF_NAV[2], { to: '/app', label: 'Mi cuenta', icon: <Home className={I} />, end: true }, { to: '/app/perfil', label: 'Perfil', icon: <UserCog className={I} /> }]
    : [USER_NAV[0], USER_NAV[1], USER_NAV[4], { to: '/app/perfil', label: 'Perfil', icon: <UserCog className={I} /> }];

  return (
    <div className="min-h-screen bg-canvas">
      <OfflineBanner />
      <aside className="fixed inset-y-0 left-0 z-[700] hidden w-64 border-r border-line bg-canvas lg:block">{sidebar}</aside>
      {drawer && (
        <div className="fixed inset-0 z-[1000] lg:hidden" onClick={() => setDrawer(false)}>
          <div className="absolute inset-0 bg-brand-950/40" />
          <aside className="absolute inset-y-0 left-0 w-72 bg-canvas shadow-lift" onClick={(e) => e.stopPropagation()}>{sidebar}</aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-[600] flex h-14 items-center justify-between border-b border-line/70 bg-canvas/90 px-4 backdrop-blur lg:h-16 lg:px-8">
          <div className="flex items-center gap-2 lg:hidden">
            <button aria-label="Abrir menú" onClick={() => setDrawer(true)} className="rounded-md p-1.5"><Menu className="h-5 w-5" /></button>
            <Logo compact />
          </div>
          <div className="hidden text-sm text-muted lg:block">Hola, <span className="font-medium text-ink">{profile.first_name || 'bienvenido'}</span></div>
          <div className="flex items-center gap-1">
            <Link to="/app/perfil" className="hidden rounded-lg border border-line bg-white px-3 py-1.5 text-sm sm:block">
              <span className="font-semibold tabular-nums text-brand-900">{profile.eco_points.toLocaleString('es-DO')}</span> <span className="text-muted">EcoPuntos</span>
            </Link>
            <NotificationsBell />
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-12">
          <Outlet />
        </main>
      </div>

      {/* Navegación inferior en móvil, con acción central */}
      <nav className="fixed inset-x-0 bottom-0 z-[700] border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Navegación principal">
        <ul className="mx-auto grid h-16 max-w-md grid-cols-5 items-center">
          {bottom.slice(0, 2).map((it) => <BottomLink key={it.to} item={it} />)}
          <li className="flex justify-center">
            <NavLink to={centerTo} aria-label={isStaffArea ? 'Escanear QR' : 'Registrar entrega'}
              className="-mt-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-lime-400 text-brand-950 shadow-lift ring-4 ring-canvas">
              <ScanLine className="h-6 w-6" />
            </NavLink>
          </li>
          {bottom.slice(2).map((it) => <BottomLink key={it.to} item={it} />)}
        </ul>
      </nav>
    </div>
  );
}

function BottomLink({ item }: { item: NavItem }) {
  return (
    <li>
      <NavLink to={item.to} end={item.end} className={({ isActive }) => cx('flex flex-col items-center gap-1 text-[11px]', isActive ? 'text-brand-900 font-medium' : 'text-muted')}>
        {item.icon}{item.label}
      </NavLink>
    </li>
  );
}
