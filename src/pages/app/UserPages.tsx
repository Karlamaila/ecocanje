import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowRight, CalendarClock, ChevronRight, Gift, MapPin, Package, QrCode, Ticket, XCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { useAsync, useOnline } from '@/lib/useAsync';
import { errMsg, fmtDate, fmtDateTime, fmtNum } from '@/lib/format';
import type { Coupon, Delivery } from '@/lib/types';
import {
  Badge, Button, Card, Checkbox, DemoBadge, Empty, ErrorBox, Field, Input, Modal, PageHeader, PartnerLogo, Segmented,
  Select, Spinner, StatusBadge, Textarea, cx, useToast
} from '@/components/ui';

// =====================================================================
// Inicio del usuario
// =====================================================================
export function UserHome() {
  const { profile } = useAuth();
  const { data, loading, error, reload } = useAsync(() => Promise.all([api.myDeliveries(profile!.id), api.coupons()]), [profile?.id]);
  if (!profile) return null;
  const deliveries = data?.[0] ?? [];
  const coupons = (data?.[1] ?? []).filter((c) => c.is_active);
  const validated = deliveries.filter((d) => d.status === 'validada');
  const kg = validated.reduce((s, d) => s + Number(d.estimated_weight_kg), 0);
  const pending = deliveries.filter((d) => d.status === 'pendiente');
  const next = coupons.filter((c) => c.cost_points > profile.eco_points).sort((a, b) => a.cost_points - b.cost_points)[0];
  const affordable = coupons.filter((c) => c.cost_points <= profile.eco_points).length;

  return (
    <div className="space-y-6">
      {error && <ErrorBox message={error} onRetry={reload} />}
      <section className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-card bg-brand-900 p-6 text-white sm:p-8">
          <p className="text-brand-100">Hola, {profile.first_name || 'bienvenido'}</p>
          <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-4">
            <div>
              <p className="text-6xl font-semibold leading-none tracking-tightest tabular-nums sm:text-7xl">{fmtNum(kg, 1)}<span className="ml-1 text-2xl text-brand-100">kg</span></p>
              <p className="mt-2 text-sm text-brand-100">de residuos electrónicos reciclados</p>
            </div>
            <div className="flex gap-8 border-white/15 sm:border-l sm:pl-8">
              <div><p className="text-3xl font-semibold tabular-nums text-lime-400">{fmtNum(profile.eco_points)}</p><p className="text-xs text-brand-100">EcoPuntos</p></div>
              <div><p className="text-3xl font-semibold tabular-nums">{validated.length}</p><p className="text-xs text-brand-100">entregas validadas</p></div>
            </div>
          </div>
          <div className="mt-8 flex flex-wrap gap-2">
            <Link to="/app/entregar" className="inline-flex h-11 items-center gap-2 rounded-lg bg-lime-400 px-5 text-sm font-medium text-brand-950 hover:bg-lime-300"><QrCode className="h-4 w-4" />Registrar entrega</Link>
            <Link to="/app/recompensas" className="inline-flex h-11 items-center gap-2 rounded-lg bg-white/10 px-5 text-sm font-medium text-white hover:bg-white/15"><Gift className="h-4 w-4" />Canjear puntos</Link>
          </div>
        </div>
        <Card className="flex flex-col p-6">
          <p className="text-sm text-muted">Tu próxima recompensa</p>
          {next ? (
            <>
              <div className="mt-4 flex items-center gap-3">
                <PartnerLogo name={next.partners?.name ?? ''} url={next.partners?.logo_url} />
                <div><p className="font-medium text-ink">{next.title}</p><p className="text-sm text-muted">{next.partners?.name}</p></div>
              </div>
              <div className="mt-5">
                <div className="h-2 overflow-hidden rounded-full bg-brand-50"><div className="h-full rounded-full bg-brand-700" style={{ width: `${Math.min(100, (profile.eco_points / next.cost_points) * 100)}%` }} /></div>
                <p className="mt-2 text-sm text-muted">Te faltan <span className="font-medium text-ink">{fmtNum(next.cost_points - profile.eco_points)}</span> EcoPuntos</p>
              </div>
            </>
          ) : <p className="mt-4 text-sm text-ink">Ya alcanzas todas las recompensas disponibles.</p>}
          <p className="mt-auto pt-6 text-sm text-muted">{affordable > 0 ? `Puedes canjear ${affordable} cupón${affordable === 1 ? '' : 'es'} ahora.` : 'Sigue reciclando para tu primer canje.'}</p>
        </Card>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-ink">Entregas pendientes</h2>
          <Link to="/app/entregas" className="text-sm font-medium text-brand-700 hover:underline">Ver todas</Link>
        </div>
        {loading ? <Spinner /> : pending.length === 0 ? (
          <Empty title="No tienes entregas pendientes" description="Registra una entrega y muestra el código QR en el punto de recolección." icon={<Package className="h-6 w-6" />}
            action={<Link to="/app/entregar" className="text-sm font-medium text-brand-700 hover:underline">Registrar entrega</Link>} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">{pending.map((d) => <DeliveryRow key={d.id} d={d} />)}</div>
        )}
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <Link to="/app/mapa" className="flex items-center gap-4 rounded-card border border-line bg-white p-5 hover:border-brand-700/40">
          <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-50 text-brand-800"><MapPin className="h-5 w-5" /></span>
          <span className="flex-1"><span className="block font-medium text-ink">Puntos de recolección</span><span className="text-sm text-muted">Horarios y aparatos que recibe cada uno</span></span>
          <ChevronRight className="h-5 w-5 text-muted" />
        </Link>
        <Link to="/app/guia" className="flex items-center gap-4 rounded-card border border-line bg-white p-5 hover:border-brand-700/40">
          <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-50 text-brand-800"><Package className="h-5 w-5" /></span>
          <span className="flex-1"><span className="block font-medium text-ink">¿Qué hago con esto?</span><span className="text-sm text-muted">Cómo preparar cada aparato y borrar tus datos</span></span>
          <ChevronRight className="h-5 w-5 text-muted" />
        </Link>
      </section>
    </div>
  );
}

function DeliveryRow({ d }: { d: Delivery }) {
  return (
    <Link to={`/app/entregas/${d.id}`} className="flex min-w-0 items-center gap-4 rounded-card border border-line bg-white p-4 hover:border-brand-700/40">
      <span className={cx('flex h-11 w-11 shrink-0 items-center justify-center rounded-lg', d.status === 'pendiente' ? 'bg-lime-300 text-brand-950' : 'bg-brand-50 text-brand-800')}>
        {d.status === 'pendiente' ? <QrCode className="h-5 w-5" /> : <Package className="h-5 w-5" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-ink">{d.quantity} × {d.electronic_devices?.name}</span>
        <span className="block truncate text-sm text-muted">{d.collection_points?.name} · {fmtDate(d.created_at)}</span>
      </span>
      <span className="flex flex-col items-end gap-1">
        <StatusBadge status={d.status} />
        {d.status === 'validada' && <span className="text-xs font-medium tabular-nums text-brand-700">+{d.points_awarded} pts</span>}
      </span>
    </Link>
  );
}

// =====================================================================
// Registrar entrega
// =====================================================================
export function NewDelivery() {
  const nav = useNavigate();
  const toast = useToast();
  const online = useOnline();
  const [params] = useSearchParams();
  const { data, loading, error, reload } = useAsync(() => Promise.all([api.devices(), api.points()]), []);
  const devices = data?.[0] ?? [];
  const points = (data?.[1] ?? []).filter((p) => p.status === 'activo');
  const [device, setDevice] = useState(params.get('aparato') ?? '');
  const [point, setPoint] = useState(params.get('punto') ?? '');
  const [quantity, setQuantity] = useState(1);
  const [condition, setCondition] = useState('usado');
  const [erased, setErased] = useState(false);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const dev = devices.find((d) => d.id === Number(device));
  const compatible = useMemo(() => points.filter((p) => !dev || p.accepted_devices?.some((a) => a.device_id === dev.id)), [points, dev]);
  useEffect(() => { if (point && !compatible.some((p) => p.id === point)) setPoint(''); }, [compatible, point]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!dev || !point) return setFormError('Elige el aparato y el punto de recolección.');
    setBusy(true); setFormError(null);
    try {
      const d = await api.createDelivery({ point, device: dev.id, quantity, condition, dataErased: erased, notes });
      toast('ok', 'Entrega registrada. Muestra el código QR en el punto.');
      nav(`/app/entregas/${d.id}`, { replace: true });
    } catch (err) { setFormError(errMsg(err)); }
    finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Registrar entrega" description="Completa los datos y te daremos un código QR para mostrar en el punto de recolección." />
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading ? <Spinner /> : (
        <form onSubmit={submit} className="space-y-6">
          <Card className="space-y-4 p-5">
            <h2 className="font-medium text-ink">¿Qué vas a entregar?</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {devices.map((d) => (
                <button type="button" key={d.id} onClick={() => setDevice(String(d.id))}
                  className={cx('rounded-lg border p-3 text-left text-sm transition-colors',
                    device === String(d.id) ? 'border-brand-900 bg-brand-900 text-white' : 'border-line bg-white hover:border-brand-700/40')}>
                  <span className="block font-medium">{d.name}</span>
                  <span className={cx('text-xs tabular-nums', device === String(d.id) ? 'text-lime-300' : 'text-muted')}>{d.points_per_unit} pts por unidad</span>
                </button>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Cantidad" htmlFor="qty" hint="Máximo 20 por entrega">
                <Input id="qty" type="number" min={1} max={20} value={quantity} onChange={(e) => setQuantity(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} />
              </Field>
              <Field label="Estado del aparato" htmlFor="cond">
                <Select id="cond" value={condition} onChange={(e) => setCondition(e.target.value)}>
                  <option value="funciona">Funciona</option>
                  <option value="usado">Usado, con fallas</option>
                  <option value="danado">Dañado, no enciende</option>
                </Select>
              </Field>
            </div>
          </Card>

          <Card className="space-y-4 p-5">
            <h2 className="font-medium text-ink">¿Dónde lo vas a entregar?</h2>
            <div className="space-y-2">
              {compatible.map((p) => (
                <label key={p.id} className={cx('flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm', point === p.id ? 'border-brand-900 bg-brand-50/60' : 'border-line hover:border-brand-700/40')}>
                  <input type="radio" name="point" value={p.id} checked={point === p.id} onChange={() => setPoint(p.id)} className="accent-brand-900" />
                  <span className="flex-1"><span className="block font-medium text-ink">{p.name}</span><span className="text-xs text-muted">{p.location}</span></span>
                  {p.is_demo && <DemoBadge />}
                </label>
              ))}
              {dev && !compatible.length && <p className="text-sm text-muted">Ningún punto abierto recibe {dev.name.toLowerCase()} en este momento.</p>}
            </div>
          </Card>

          <Card className="space-y-4 p-5">
            {dev?.stores_data && (
              <Checkbox checked={erased} onChange={setErased} label="Borré mis datos personales"
                description="Cerré sesión de mis cuentas y restablecí el aparato a valores de fábrica (o pediré la destrucción del disco)." />
            )}
            <Field label="Notas para el encargado (opcional)" htmlFor="notes">
              <Textarea id="notes" maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej.: incluye el cargador original" />
            </Field>
            {dev && (
              <div className="flex items-center justify-between rounded-lg bg-canvas px-4 py-3 text-sm">
                <span className="text-muted">EcoPuntos al validarse</span>
                <span className="text-lg font-semibold tabular-nums text-brand-900">{dev.points_per_unit * quantity}</span>
              </div>
            )}
          </Card>

          {formError && <ErrorBox message={formError} />}
          {!online && <ErrorBox message="Sin conexión. Conéctate a internet para registrar la entrega." />}
          <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!online || !dev || !point || (dev.stores_data && !erased)}>
            Generar código QR
          </Button>
        </form>
      )}
    </div>
  );
}

// =====================================================================
// Lista y detalle de entregas
// =====================================================================
export function MyDeliveries() {
  const { profile } = useAuth();
  const { data, loading, error, reload } = useAsync(() => api.myDeliveries(profile!.id), [profile?.id]);
  const [filter, setFilter] = useState<'todas' | 'pendiente' | 'validada' | 'otras'>('todas');
  const list = (data ?? []).filter((d) => filter === 'todas' || (filter === 'otras' ? ['rechazada', 'cancelada'].includes(d.status) : d.status === filter));
  return (
    <div>
      <PageHeader title="Mis entregas" description="Tu historial de entregas y su estado."
        actions={<Link to="/app/entregar" className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-900 px-4 text-sm font-medium text-white hover:bg-brand-800"><QrCode className="h-4 w-4" />Nueva entrega</Link>} />
      <div className="mb-4 overflow-x-auto">
        <Segmented value={filter} onChange={setFilter} options={[{ value: 'todas', label: 'Todas' }, { value: 'pendiente', label: 'Pendientes' }, { value: 'validada', label: 'Validadas' }, { value: 'otras', label: 'Rechazadas o canceladas' }]} />
      </div>
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading ? <Spinner /> : list.length === 0 ? <Empty title="Sin entregas" description="Cuando registres una entrega aparecerá aquí." /> : (
        <div className="grid gap-3 sm:grid-cols-2">{list.map((d) => <DeliveryRow key={d.id} d={d} />)}</div>
      )}
    </div>
  );
}

export function DeliveryDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { refreshProfile } = useAuth();
  const { data: d, loading, error, reload, setData } = useAsync(() => api.delivery(id!), [id]);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  // Mientras esté pendiente, consulta el estado cada 6 s para mostrar la validación al instante
  useEffect(() => {
    if (d?.status !== 'pendiente') return;
    const t = setInterval(async () => {
      try {
        const fresh = await api.delivery(id!);
        if (fresh && fresh.status !== 'pendiente') { setData(fresh); void refreshProfile(); }
      } catch { /* sin conexión: se reintenta */ }
    }, 6000);
    return () => clearInterval(t);
  }, [d?.status, id, setData, refreshProfile]);

  if (loading) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!d) return <Empty title="Entrega no encontrada" action={<Link to="/app/entregas" className="text-sm font-medium text-brand-700">Volver</Link>} />;

  async function cancel() {
    setBusy(true);
    try { setData({ ...d!, ...(await api.cancelDelivery(d!.id)) }); toast('ok', 'Entrega cancelada.'); setConfirm(false); }
    catch (e) { toast('error', errMsg(e)); }
    finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-md">
      <Link to="/app/entregas" className="mb-4 inline-block text-sm text-muted hover:text-ink">← Mis entregas</Link>
      <div className="overflow-hidden rounded-card border border-line bg-white shadow-soft">
        <div className="bg-brand-900 px-6 pb-8 pt-6 text-white">
          <div className="flex items-center justify-between">
            <span className="text-sm text-brand-100">Comprobante de entrega</span>
            <StatusBadge status={d.status} />
          </div>
          <p className="mt-4 text-2xl font-semibold tracking-tight">{d.quantity} × {d.electronic_devices?.name}</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-brand-100"><MapPin className="h-4 w-4" />{d.collection_points?.name}</p>
        </div>
        {/* perforación del ticket */}
        <div className="relative -mt-3 flex items-center px-3">
          <span className="absolute -left-3 h-6 w-6 rounded-full bg-canvas" /><span className="absolute -right-3 h-6 w-6 rounded-full bg-canvas" />
          <span className="mx-3 w-full border-t-2 border-dashed border-line" />
        </div>
        <div className="px-6 pb-6 pt-5">
          {d.status === 'pendiente' ? (
            <div className="flex flex-col items-center">
              <div className="rounded-xl border border-line p-3">
                <QRCodeSVG value={`ecocanje:entrega:${d.code}`} size={208} level="M" fgColor="#17352A" marginSize={1} title="Código QR de la entrega" />
              </div>
              <p className="mt-4 text-center text-sm text-muted">Muestra este código al encargado del punto. Se actualizará solo cuando valide tu entrega.</p>
              <p className="mt-2 font-mono text-xs tracking-wider text-muted">{d.code.slice(0, 4)} {d.code.slice(4, 8)} · {d.code.slice(-4)}</p>
            </div>
          ) : d.status === 'validada' ? (
            <div className="text-center">
              <p className="text-5xl font-semibold tracking-tightest tabular-nums text-brand-900">+{d.points_awarded}</p>
              <p className="mt-1 text-sm text-muted">EcoPuntos acreditados el {fmtDateTime(d.validated_at)}</p>
            </div>
          ) : d.status === 'rechazada' ? (
            <div className="flex items-start gap-3 rounded-lg bg-red-50 p-4 text-sm text-red-800"><XCircle className="mt-0.5 h-4 w-4 shrink-0" /><span><strong>Entrega rechazada.</strong> {d.rejection_reason}</span></div>
          ) : <p className="text-center text-sm text-muted">Cancelaste esta entrega.</p>}

          <dl className="mt-6 grid grid-cols-2 gap-y-3 border-t border-line pt-4 text-sm">
            <dt className="text-muted">Registrada</dt><dd className="text-right">{fmtDateTime(d.created_at)}</dd>
            <dt className="text-muted">Peso estimado</dt><dd className="text-right tabular-nums">{fmtNum(d.estimated_weight_kg, 2)} kg</dd>
            <dt className="text-muted">Estado del aparato</dt><dd className="text-right">{{ funciona: 'Funciona', usado: 'Usado', danado: 'Dañado' }[d.condition]}</dd>
            {d.notes && <><dt className="text-muted">Notas</dt><dd className="text-right">{d.notes}</dd></>}
          </dl>
          {d.is_demo && <p className="mt-4"><DemoBadge /></p>}
        </div>
      </div>
      {d.status === 'pendiente' && <Button variant="ghost" className="mt-3 w-full" onClick={() => setConfirm(true)}>Cancelar entrega</Button>}
      <Modal open={confirm} onClose={() => setConfirm(false)} title="¿Cancelar esta entrega?"
        footer={<><Button variant="secondary" onClick={() => setConfirm(false)}>Volver</Button><Button variant="danger" loading={busy} onClick={cancel}>Cancelar entrega</Button></>}>
        <p className="text-sm text-muted">El código QR dejará de funcionar. Podrás registrar una nueva entrega cuando quieras.</p>
      </Modal>
    </div>
  );
}

// =====================================================================
// Recompensas y canje
// =====================================================================
export function Rewards() {
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();
  const online = useOnline();
  const [tab, setTab] = useState<'catalogo' | 'mios'>('catalogo');
  const { data, loading, error, reload } = useAsync(() => Promise.all([api.coupons(), api.myRedemptions(profile!.id)]), [profile?.id]);
  const [pick, setPick] = useState<Coupon | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ code: string; title: string } | null>(null);
  if (!profile) return null;
  const today = new Date().toISOString().slice(0, 10);
  const coupons = (data?.[0] ?? []).filter((c) => c.is_active && c.partners?.is_active !== false);
  const mine = data?.[1] ?? [];

  async function redeem() {
    if (!pick) return;
    setBusy(true);
    try {
      const r = await api.redeem(pick.id);
      setResult({ code: r.code, title: pick.title });
      setPick(null);
      await refreshProfile();
      void reload();
    } catch (e) { toast('error', errMsg(e)); }
    finally { setBusy(false); }
  }

  return (
    <div>
      <PageHeader title="Recompensas" description="Cambia tus EcoPuntos por cupones de comercios aliados."
        actions={<div className="rounded-lg border border-line bg-white px-4 py-2 text-sm"><span className="text-lg font-semibold tabular-nums text-brand-900">{fmtNum(profile.eco_points)}</span> <span className="text-muted">EcoPuntos disponibles</span></div>} />
      <div className="mb-5"><Segmented value={tab} onChange={setTab} options={[{ value: 'catalogo', label: 'Cupones disponibles' }, { value: 'mios', label: `Mis cupones (${mine.length})` }]} /></div>
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading ? <Spinner /> : tab === 'catalogo' ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {coupons.map((c) => {
            const expired = c.expires_at < today;
            const soldOut = c.stock !== null && c.stock <= 0;
            const missing = c.cost_points - profile.eco_points;
            return (
              <Card key={c.id} as="article" className="flex flex-col p-5">
                <div className="flex items-center gap-3">
                  <PartnerLogo name={c.partners?.name ?? ''} url={c.partners?.logo_url} />
                  <p className="text-sm text-muted">{c.partners?.name}</p>
                </div>
                <h3 className="mt-4 text-lg font-semibold leading-snug text-ink">{c.title}</h3>
                <p className="mt-1 text-sm text-muted">{c.description}</p>
                <p className="mt-3 flex items-center gap-1.5 text-xs text-muted"><CalendarClock className="h-3.5 w-3.5" />Vence el {fmtDate(c.expires_at)}{c.stock !== null && ` · quedan ${c.stock}`}</p>
                <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                  <p><span className="text-2xl font-semibold tabular-nums text-ink">{c.cost_points}</span> <span className="text-sm text-muted">pts</span></p>
                  {expired ? <Badge>Vencido</Badge> : soldOut ? <Badge>Agotado</Badge> : missing > 0 ? <span className="text-xs text-muted">Te faltan {missing}</span> : (
                    <Button size="sm" onClick={() => setPick(c)} disabled={!online}>Canjear</Button>
                  )}
                </div>
              </Card>
            );
          })}
          {!coupons.length && <Empty title="No hay cupones disponibles" />}
        </div>
      ) : mine.length === 0 ? (
        <Empty title="Aún no has canjeado cupones" icon={<Ticket className="h-6 w-6" />} action={<Button variant="secondary" onClick={() => setTab('catalogo')}>Ver cupones</Button>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {mine.map((r) => (
            <Card key={r.id} className="flex items-center gap-4 p-4">
              <PartnerLogo name={r.coupons?.partners?.name ?? ''} url={r.coupons?.partners?.logo_url} size={44} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-ink">{r.coupons?.title}</p>
                <p className="text-xs text-muted">{r.coupons?.partners?.name} · canjeado el {fmtDate(r.created_at)}</p>
              </div>
              <div className="text-right">
                <p className="font-mono text-sm font-semibold tracking-wider text-brand-900">{r.code}</p>
                <Badge className={r.status === 'activo' ? 'border-brand-100 bg-brand-50 text-brand-800' : undefined}>{r.status === 'activo' ? 'Disponible' : r.status === 'usado' ? 'Usado' : 'Vencido'}</Badge>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!pick} onClose={() => setPick(null)} title="Confirmar canje"
        footer={<><Button variant="secondary" onClick={() => setPick(null)}>Volver</Button><Button loading={busy} onClick={redeem} disabled={!online}>Canjear {pick?.cost_points} pts</Button></>}>
        {pick && (
          <div className="space-y-3 text-sm">
            <p className="text-ink"><strong>{pick.title}</strong> en {pick.partners?.name}.</p>
            <p className="text-muted">{pick.conditions}</p>
            <div className="flex justify-between rounded-lg bg-canvas px-4 py-3"><span className="text-muted">Saldo después del canje</span><span className="font-semibold tabular-nums">{fmtNum(profile.eco_points - pick.cost_points)} pts</span></div>
          </div>
        )}
      </Modal>
      <Modal open={!!result} onClose={() => setResult(null)} title="Cupón canjeado"
        footer={<Button onClick={() => { setResult(null); setTab('mios'); }}>Ver mis cupones</Button>}>
        {result && (
          <div className="text-center">
            <p className="text-sm text-muted">{result.title}</p>
            <p className="mt-3 font-mono text-3xl font-semibold tracking-widest text-brand-900">{result.code}</p>
            <p className="mt-3 text-sm text-muted">Presenta este código en el comercio. También lo encuentras en «Mis cupones».</p>
          </div>
        )}
      </Modal>
    </div>
  );
}

// =====================================================================
// Perfil y movimientos
// =====================================================================
export function ProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => Promise.all([api.myPointsTx(profile!.id), api.myDeliveries(profile!.id)]), [profile?.id]);
  const [first, setFirst] = useState(profile?.first_name ?? '');
  const [last, setLast] = useState(profile?.last_name ?? '');
  const [busy, setBusy] = useState(false);
  if (!profile) return null;
  const tx = data?.[0] ?? [];
  const deliveries = data?.[1] ?? [];

  async function save(e: FormEvent) {
    e.preventDefault();
    if (first.trim().length < 2 || last.trim().length < 2) return toast('error', 'Escribe tu nombre y apellido.');
    setBusy(true);
    try { await api.updateMyName(profile!.id, first.trim(), last.trim()); await refreshProfile(); toast('ok', 'Datos guardados.'); }
    catch (err) { toast('error', errMsg(err)); }
    finally { setBusy(false); }
  }

  return (
    <div>
      <PageHeader title="Mi perfil" />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-card bg-brand-900 p-5 text-white"><p className="text-sm text-brand-100">EcoPuntos</p><p className="mt-2 text-3xl font-semibold tabular-nums text-lime-400">{fmtNum(profile.eco_points)}</p></div>
            <div className="rounded-card border border-line bg-white p-5"><p className="text-sm text-muted">Entregas</p><p className="mt-2 text-3xl font-semibold tabular-nums">{deliveries.filter((d) => d.status === 'validada').length}</p></div>
          </div>
          <Card className="p-5">
            <form onSubmit={save} className="space-y-4">
              <h2 className="font-medium text-ink">Datos personales</h2>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Nombre" htmlFor="pf"><Input id="pf" value={first} onChange={(e) => setFirst(e.target.value)} /></Field>
                <Field label="Apellido" htmlFor="pl"><Input id="pl" value={last} onChange={(e) => setLast(e.target.value)} /></Field>
              </div>
              <Field label="Correo electrónico" htmlFor="pe" hint="El correo no se puede cambiar desde aquí."><Input id="pe" value={profile.email} disabled /></Field>
              <Button type="submit" loading={busy}>Guardar cambios</Button>
            </form>
          </Card>
          <Link to="/app/recompensas" className="flex items-center justify-between rounded-card border border-line bg-white p-5 hover:border-brand-700/40">
            <span className="flex items-center gap-3 font-medium text-ink"><Ticket className="h-5 w-5 text-brand-700" />Mis cupones</span><ArrowRight className="h-4 w-4 text-muted" />
          </Link>
        </div>
        <Card className="p-5">
          <h2 className="mb-4 font-medium text-ink">Movimientos de EcoPuntos</h2>
          {error && <ErrorBox message={error} onRetry={reload} />}
          {loading ? <Spinner /> : tx.length === 0 ? <p className="py-8 text-center text-sm text-muted">Todavía no tienes movimientos.</p> : (
            <ul className="divide-y divide-line">
              {tx.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1"><p className="truncate text-sm text-ink">{t.description}</p><p className="text-xs text-muted">{fmtDateTime(t.created_at)}</p></div>
                  <div className="text-right">
                    <p className={cx('font-semibold tabular-nums', t.amount > 0 ? 'text-brand-700' : 'text-ink')}>{t.amount > 0 ? '+' : ''}{t.amount}</p>
                    <p className="text-xs tabular-nums text-muted">saldo {fmtNum(t.balance_after)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
