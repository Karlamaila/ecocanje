import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { errMsg } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { Button, ErrorBox, Field, Input } from '@/components/ui';
import { Logo } from '@/components/layout/Layout';

function AuthFrame({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-2">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Link to="/" aria-label="Volver al inicio"><Logo /></Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </div>
      <div className="relative hidden overflow-hidden bg-brand-900 lg:block">
        <div className="absolute inset-0 flex flex-col justify-end p-12 text-white">
          <p className="text-[64px] font-semibold leading-none tracking-tightest text-lime-400">3</p>
          <p className="mt-2 max-w-sm text-lg text-brand-100">aparatos sin usar guarda en promedio cada persona de la comunidad UNIBE, según la encuesta del proyecto.</p>
          <p className="mt-8 text-sm text-brand-100/70">EcoCanje · UNIBE</p>
        </div>
        <svg className="absolute -right-24 -top-24 opacity-20" width="520" height="520" viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r="48" fill="none" stroke="#C2EA6A" strokeWidth="0.4" />
          <circle cx="50" cy="50" r="36" fill="none" stroke="#C2EA6A" strokeWidth="0.4" />
          <circle cx="50" cy="50" r="24" fill="none" stroke="#C2EA6A" strokeWidth="0.4" />
        </svg>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { session, profile } = useAuth();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (session && profile) {
    const home = profile.role === 'admin' ? '/admin' : profile.role === 'encargado' ? '/encargado' : '/app';
    return <Navigate to={loc.state?.from ?? home} replace />;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null); setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setError(errMsg(error));
    else nav(loc.state?.from ?? '/app', { replace: true });
  }

  return (
    <AuthFrame title="Inicia sesión" subtitle={<>¿No tienes cuenta? <Link to="/registro" className="font-medium text-brand-700 hover:underline">Crea una</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <ErrorBox message={error} />}
        <Field label="Correo electrónico" htmlFor="email">
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Contraseña" htmlFor="password">
          <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <div className="flex justify-end"><Link to="/recuperar" className="text-sm font-medium text-brand-700 hover:underline">¿Olvidaste tu contraseña?</Link></div>
        <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!email || !password}>Iniciar sesión</Button>
      </form>
    </AuthFrame>
  );
}

export function RegisterPage() {
  const { session } = useAuth();
  const [form, setForm] = useState({ first: '', last: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const nav = useNavigate();
  if (session) return <Navigate to="/app" replace />;

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  function validate() {
    const er: Record<string, string> = {};
    if (form.first.trim().length < 2) er.first = 'Escribe tu nombre.';
    if (form.last.trim().length < 2) er.last = 'Escribe tu apellido.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) er.email = 'Escribe un correo válido.';
    if (form.password.length < 8) er.password = 'Usa al menos 8 caracteres.';
    else if (!/[0-9]/.test(form.password) || !/[a-zA-Z]/.test(form.password)) er.password = 'Combina letras y números.';
    if (form.confirm !== form.password) er.confirm = 'Las contraseñas no coinciden.';
    setErrors(er);
    return Object.keys(er).length === 0;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setError(null); setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: form.email.trim(), password: form.password,
      options: { data: { first_name: form.first.trim(), last_name: form.last.trim() }, emailRedirectTo: `${window.location.origin}/app` }
    });
    setBusy(false);
    if (error) return setError(errMsg(error));
    if (data.session) nav('/app', { replace: true });
    else setSent(true);
  }

  if (sent) return (
    <AuthFrame title="Revisa tu correo">
      <div className="rounded-card border border-line bg-white p-6 text-sm text-ink">
        <MailCheck className="mb-3 h-6 w-6 text-brand-700" />
        Enviamos un enlace de confirmación a <strong>{form.email}</strong>. Ábrelo para activar tu cuenta y luego inicia sesión.
      </div>
      <Link to="/login" className="mt-4 inline-block text-sm font-medium text-brand-700 hover:underline">Ir a iniciar sesión</Link>
    </AuthFrame>
  );

  return (
    <AuthFrame title="Crea tu cuenta" subtitle={<>¿Ya tienes una? <Link to="/login" className="font-medium text-brand-700 hover:underline">Inicia sesión</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <ErrorBox message={error} />}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nombre" htmlFor="first" error={errors.first}><Input id="first" autoComplete="given-name" value={form.first} onChange={set('first')} /></Field>
          <Field label="Apellido" htmlFor="last" error={errors.last}><Input id="last" autoComplete="family-name" value={form.last} onChange={set('last')} /></Field>
        </div>
        <Field label="Correo electrónico" htmlFor="remail" error={errors.email}><Input id="remail" type="email" autoComplete="email" value={form.email} onChange={set('email')} /></Field>
        <Field label="Contraseña" htmlFor="rpass" error={errors.password} hint="Mínimo 8 caracteres, con letras y números.">
          <Input id="rpass" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} />
        </Field>
        <Field label="Confirma la contraseña" htmlFor="rconf" error={errors.confirm}><Input id="rconf" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} /></Field>
        <Button type="submit" size="lg" className="w-full" loading={busy}>Crear cuenta</Button>
        <p className="text-xs text-muted">Al registrarte aceptas que guardemos tu nombre, correo y entregas para gestionar tus EcoPuntos.</p>
      </form>
    </AuthFrame>
  );
}

export function ForgotPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/restablecer` });
    setBusy(false);
    if (error) setError(errMsg(error)); else setSent(true);
  }
  return (
    <AuthFrame title="Recupera tu contraseña" subtitle="Te enviaremos un enlace para crear una nueva.">
      {sent ? (
        <div className="rounded-card border border-line bg-white p-6 text-sm">
          <MailCheck className="mb-3 h-6 w-6 text-brand-700" />
          Si existe una cuenta con <strong>{email}</strong>, recibirás el enlace en unos minutos. Revisa también la carpeta de spam.
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <ErrorBox message={error} />}
          <Field label="Correo electrónico" htmlFor="femail"><Input id="femail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!email}>Enviar enlace</Button>
        </form>
      )}
      <Link to="/login" className="mt-4 inline-block text-sm font-medium text-brand-700 hover:underline">Volver a iniciar sesión</Link>
    </AuthFrame>
  );
}

export function ResetPage() {
  const nav = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => { if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') setReady(true); });
    supabase.auth.getSession().then(({ data: s }) => { if (s.session) setReady(true); });
    return () => data.subscription.unsubscribe();
  }, []);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError('Usa al menos 8 caracteres.');
    if (password !== confirm) return setError('Las contraseñas no coinciden.');
    setBusy(true); setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setError(errMsg(error)); else nav('/app', { replace: true });
  }
  return (
    <AuthFrame title="Crea una nueva contraseña">
      {!ready ? <p className="text-sm text-muted">Abre esta página desde el enlace que enviamos a tu correo. Si el enlace venció, <Link to="/recuperar" className="font-medium text-brand-700 hover:underline">pide uno nuevo</Link>.</p> : (
        <form onSubmit={submit} className="space-y-4">
          {error && <ErrorBox message={error} />}
          <Field label="Nueva contraseña" htmlFor="np"><Input id="np" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <Field label="Confirma la contraseña" htmlFor="nc"><Input id="nc" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
          <Button type="submit" size="lg" className="w-full" loading={busy}>Guardar contraseña</Button>
        </form>
      )}
    </AuthFrame>
  );
}

export function DisabledPage() {
  const { signOut } = useAuth();
  return (
    <AuthFrame title="Tu cuenta está desactivada" subtitle="Un administrador desactivó esta cuenta. Escribe a la Dirección de Sostenibilidad de UNIBE si crees que es un error.">
      <Button variant="secondary" onClick={() => void signOut()}>Cerrar sesión</Button>
    </AuthFrame>
  );
}
