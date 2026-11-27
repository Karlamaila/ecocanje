import { lazy, Suspense, useEffect } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { isSupabaseConfigured } from './lib/supabase';
import { AppShell, Logo, PublicLayout, RequireAuth } from './components/layout/Layout';
import { Spinner } from './components/ui';
import Landing from './pages/Landing';
import MapPage from './pages/MapPage';
import GuidePage from './pages/GuidePage';
import { DisabledPage, ForgotPage, LoginPage, RegisterPage, ResetPage } from './pages/auth/AuthPages';
import { DeliveryDetail, MyDeliveries, NewDelivery, ProfilePage, Rewards, UserHome } from './pages/app/UserPages';

const Staff = {
  Home: lazy(() => import('./pages/staff/StaffPages').then((m) => ({ default: m.StaffHome }))),
  Scan: lazy(() => import('./pages/staff/StaffPages').then((m) => ({ default: m.StaffScan }))),
  History: lazy(() => import('./pages/staff/StaffPages').then((m) => ({ default: m.StaffHistory })))
};
const admin = (name: keyof typeof import('./pages/admin/AdminPages')) =>
  lazy(() => import('./pages/admin/AdminPages').then((m) => ({ default: m[name] as React.ComponentType })));
const Admin = {
  Home: admin('AdminHome'), Users: admin('AdminUsers'), Points: admin('AdminPoints'), Staff: admin('AdminStaff'),
  Partners: admin('AdminPartners'), Coupons: admin('AdminCoupons'), Deliveries: admin('AdminDeliveries'),
  Devices: admin('AdminDevices'), Reports: admin('AdminReports')
};

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <p className="text-6xl font-semibold tracking-tightest text-brand-900">404</p>
      <p className="mt-3 text-muted">Esta página no existe.</p>
      <Link to="/" className="mt-6 inline-block text-sm font-medium text-brand-700 hover:underline">Volver al inicio</Link>
    </main>
  );
}

function MissingConfig() {
  return (
    <main className="mx-auto max-w-lg px-6 py-24">
      <Logo />
      <h1 className="mt-8 text-2xl font-semibold">Falta conectar Supabase</h1>
      <p className="mt-3 text-sm text-muted">Configura las variables <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code> (en <code>.env.local</code> o en Vercel → Settings → Environment Variables) y vuelve a desplegar. Los pasos están en el README.</p>
    </main>
  );
}

export default function App() {
  if (!isSupabaseConfigured) return <MissingConfig />;
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<Spinner />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Landing />} />
            <Route path="/mapa" element={<MapPage />} />
            <Route path="/guia" element={<GuidePage />} />
          </Route>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/registro" element={<RegisterPage />} />
          <Route path="/recuperar" element={<ForgotPage />} />
          <Route path="/restablecer" element={<ResetPage />} />
          <Route path="/cuenta-desactivada" element={<DisabledPage />} />

          <Route element={<RequireAuth><AppShell /></RequireAuth>}>
            <Route path="/app" element={<UserHome />} />
            <Route path="/app/mapa" element={<MapPage inApp />} />
            <Route path="/app/guia" element={<GuidePage inApp />} />
            <Route path="/app/entregar" element={<NewDelivery />} />
            <Route path="/app/entregas" element={<MyDeliveries />} />
            <Route path="/app/entregas/:id" element={<DeliveryDetail />} />
            <Route path="/app/recompensas" element={<Rewards />} />
            <Route path="/app/perfil" element={<ProfilePage />} />
          </Route>
          <Route element={<RequireAuth roles={['encargado', 'admin']}><AppShell /></RequireAuth>}>
            <Route path="/encargado" element={<Staff.Home />} />
            <Route path="/encargado/escanear" element={<Staff.Scan />} />
            <Route path="/encargado/historial" element={<Staff.History />} />
          </Route>
          <Route element={<RequireAuth roles={['admin']}><AppShell /></RequireAuth>}>
            <Route path="/admin" element={<Admin.Home />} />
            <Route path="/admin/usuarios" element={<Admin.Users />} />
            <Route path="/admin/puntos" element={<Admin.Points />} />
            <Route path="/admin/encargados" element={<Admin.Staff />} />
            <Route path="/admin/comercios" element={<Admin.Partners />} />
            <Route path="/admin/cupones" element={<Admin.Coupons />} />
            <Route path="/admin/entregas" element={<Admin.Deliveries />} />
            <Route path="/admin/aparatos" element={<Admin.Devices />} />
            <Route path="/admin/reportes" element={<Admin.Reports />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  );
}
