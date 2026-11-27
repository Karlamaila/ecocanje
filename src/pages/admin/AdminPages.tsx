import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import { Download, Pencil, Plus, Search, Trash2, Upload } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { useAsync } from '@/lib/useAsync';
import { ALL_DAYS, DAY_LABELS, downloadCsv, errMsg, fmtDate, fmtDateTime, fmtNum, fullName, STATUS_LABEL } from '@/lib/format';
import type { CollectionPoint, Coupon, Delivery, DeliveryStatus, Device, Partner, Profile, Role } from '@/lib/types';
import {
  Badge, Button, Card, Checkbox, DemoBadge, ErrorBox, Field, Input, Modal, PageHeader, PartnerLogo, Segmented, Select,
  Spinner, Stat, StatusBadge, Table, Td, Textarea, cx, useToast
} from '@/components/ui';

const CHART = ['#17352A', '#315C48', '#6E9A7F', '#A9D84B', '#C9D8CD', '#8C9A91'];
const ROLE_LABEL: Record<Role, string> = { usuario: 'Usuario', encargado: 'Encargado', admin: 'Administrador' };
const tooltipStyle = { borderRadius: 10, border: '1px solid #E4EAE5', fontSize: 12 };

// ---------------- utilidades de reportes
type Period = '30' | '90' | '365' | 'all';
function inPeriod(iso: string, p: Period) {
  if (p === 'all') return true;
  return Date.now() - new Date(iso).getTime() <= Number(p) * 86400000;
}
function monthKey(iso: string) { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }
function monthLabel(key: string) { const [y, m] = key.split('-').map(Number); return new Intl.DateTimeFormat('es-DO', { month: 'short' }).format(new Date(y, m - 1, 1)); }

function useAdminData() {
  return useAsync(() => Promise.all([api.allDeliveries(), api.allProfiles(), api.allRedemptions(), api.points(), api.devices(true)]), []);
}

// =====================================================================
// Resumen
// =====================================================================
export function AdminHome() {
  const { data, loading, error, reload } = useAdminData();
  if (loading) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const [dels, profiles, reds] = data!;
  const ok = dels.filter((d) => d.status === 'validada');
  const kg = ok.reduce((s, d) => s + Number(d.estimated_weight_kg), 0);
  const pts = ok.reduce((s, d) => s + d.points_awarded, 0);
  const active = new Set(dels.filter((d) => inPeriod(d.created_at, '90')).map((d) => d.user_id)).size;
  const byMonth = Object.entries(ok.reduce<Record<string, number>>((a, d) => { const k = monthKey(d.created_at); a[k] = (a[k] ?? 0) + Number(d.estimated_weight_kg); return a; }, {}))
    .sort(([a], [b]) => a.localeCompare(b)).slice(-6).map(([k, v]) => ({ mes: monthLabel(k), kg: Math.round(v * 10) / 10 }));
  const pending = dels.filter((d) => d.status === 'pendiente');

  return (
    <div>
      <PageHeader title="Resumen" description="Indicadores generales calculados con los datos guardados en la base de datos."
        actions={<Link to="/admin/reportes" className="inline-flex h-10 items-center rounded-lg border border-line bg-white px-4 text-sm font-medium hover:border-brand-700/40">Ver reportes</Link>} />
      {dels.some((d) => d.is_demo) && <p className="mb-4 flex items-center gap-2 text-xs text-muted"><DemoBadge />Incluye entregas de demostración.</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Stat tone="dark" label="Kg recolectados" value={fmtNum(kg, 1)} unit="kg" />
        <Stat label="Usuarios registrados" value={fmtNum(profiles.length)} />
        <Stat label="Entregas totales" value={fmtNum(dels.length)} hint={`${ok.length} validadas · ${pending.length} pendientes`} />
        <Stat label="EcoPuntos otorgados" value={fmtNum(pts)} />
        <Stat label="Usuarios activos" value={fmtNum(active)} hint="Con entregas en los últimos 90 días" />
        <Stat label="Cupones canjeados" value={fmtNum(reds.length)} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card className="p-5">
          <p className="font-medium text-ink">Kg recolectados por mes</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer>
              <AreaChart data={byMonth} margin={{ left: -16, right: 8, top: 8 }}>
                <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#315C48" stopOpacity={0.25} /><stop offset="100%" stopColor="#315C48" stopOpacity={0} /></linearGradient></defs>
                <CartesianGrid stroke="#E4EAE5" vertical={false} />
                <XAxis dataKey="mes" tickLine={false} axisLine={false} fontSize={12} stroke="#69746D" />
                <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="#69746D" />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v} kg`, 'Recolectado']} />
                <Area type="monotone" dataKey="kg" stroke="#17352A" strokeWidth={2} fill="url(#g)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between"><p className="font-medium text-ink">Entregas pendientes</p><Badge>{pending.length}</Badge></div>
          <ul className="mt-3 divide-y divide-line">
            {pending.slice(0, 6).map((d) => (
              <li key={d.id} className="py-2.5 text-sm">
                <p className="font-medium text-ink">{d.quantity} × {d.electronic_devices?.name}</p>
                <p className="text-xs text-muted">{fullName(d.profiles)} · {d.collection_points?.name}</p>
              </li>
            ))}
            {!pending.length && <li className="py-6 text-center text-sm text-muted">Sin pendientes.</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}

// =====================================================================
// Usuarios
// =====================================================================
export function AdminUsers() {
  const { profile: me } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload, setData } = useAsync(() => api.allProfiles(), []);
  const [q, setQ] = useState('');
  const [role, setRole] = useState<'' | Role>('');
  const [status, setStatus] = useState<'' | 'activo' | 'inactivo'>('');
  const [view, setView] = useState<Profile | null>(null);
  const list = (data ?? []).filter((p) =>
    (!q || `${p.first_name} ${p.last_name} ${p.email}`.toLowerCase().includes(q.toLowerCase())) &&
    (!role || p.role === role) && (!status || (status === 'activo') === p.is_active));

  async function changeRole(p: Profile, r: Role) {
    try { await api.setRole(p.id, r); setData((data ?? []).map((x) => x.id === p.id ? { ...x, role: r } : x)); toast('ok', `${fullName(p)} ahora es ${ROLE_LABEL[r].toLowerCase()}.`); }
    catch (e) { toast('error', errMsg(e)); }
  }
  async function toggle(p: Profile) {
    try { await api.setActive(p.id, !p.is_active); setData((data ?? []).map((x) => x.id === p.id ? { ...x, is_active: !p.is_active } : x)); toast('ok', p.is_active ? 'Cuenta desactivada.' : 'Cuenta activada.'); }
    catch (e) { toast('error', errMsg(e)); }
  }

  return (
    <div>
      <PageHeader title="Usuarios" description="Consulta cuentas, cambia roles y activa o desactiva el acceso." />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-muted" /><Input className="pl-9" placeholder="Buscar por nombre o correo" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Select className="sm:w-44" value={role} onChange={(e) => setRole(e.target.value as Role | '')}><option value="">Todos los roles</option>{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Select className="sm:w-40" value={status} onChange={(e) => setStatus(e.target.value as '' | 'activo' | 'inactivo')}><option value="">Todos</option><option value="activo">Activos</option><option value="inactivo">Inactivos</option></Select>
      </div>
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading ? <Spinner /> : (
        <Table head={['Nombre', 'Correo', 'Rol', 'EcoPuntos', 'Estado', '']} empty={!list.length}>
          {list.map((p) => (
            <tr key={p.id}>
              <Td><button className="font-medium text-ink hover:underline" onClick={() => setView(p)}>{fullName(p)}</button></Td>
              <Td className="text-muted">{p.email}</Td>
              <Td>
                <Select className="h-8 w-36 text-xs" value={p.role} disabled={p.id === me?.id} onChange={(e) => changeRole(p, e.target.value as Role)} aria-label={`Rol de ${fullName(p)}`}>
                  {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Select>
              </Td>
              <Td className="tabular-nums">{fmtNum(p.eco_points)}</Td>
              <Td>{p.is_active ? <Badge className="border-brand-100 bg-brand-50 text-brand-800">Activo</Badge> : <Badge>Inactivo</Badge>}</Td>
              <Td className="text-right">{p.id !== me?.id && <Button size="sm" variant={p.is_active ? 'danger' : 'secondary'} onClick={() => toggle(p)}>{p.is_active ? 'Desactivar' : 'Activar'}</Button>}</Td>
            </tr>
          ))}
        </Table>
      )}
      <Modal open={!!view} onClose={() => setView(null)} title="Información del usuario">
        {view && (
          <dl className="grid grid-cols-2 gap-y-3 text-sm">
            <dt className="text-muted">Nombre</dt><dd>{fullName(view)}</dd>
            <dt className="text-muted">Correo</dt><dd className="break-all">{view.email}</dd>
            <dt className="text-muted">Rol</dt><dd>{ROLE_LABEL[view.role]}</dd>
            <dt className="text-muted">EcoPuntos</dt><dd className="tabular-nums">{fmtNum(view.eco_points)}</dd>
            <dt className="text-muted">Registrado</dt><dd>{fmtDate(view.created_at)}</dd>
            <dt className="text-muted">Estado</dt><dd>{view.is_active ? 'Activo' : 'Inactivo'}</dd>
          </dl>
        )}
      </Modal>
    </div>
  );
}

// =====================================================================
// Puntos de recolección
// =====================================================================
const emptyPoint = (): Partial<CollectionPoint> & { name: string } => ({
  name: '', location: '', latitude: 18.4723, longitude: -69.9147, opening_time: '08:00', closing_time: '17:00',
  days: ['lun', 'mar', 'mie', 'jue', 'vie'], description: '', status: 'activo', is_demo: false
});

export function AdminPoints() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => Promise.all([api.pointsWithStaff(), api.devices(true), api.allProfiles()]), []);
  const [edit, setEdit] = useState<(Partial<CollectionPoint> & { name: string }) | null>(null);
  const [devIds, setDevIds] = useState<number[]>([]);
  const [staffIds, setStaffIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState<CollectionPoint | null>(null);
  const points = data?.[0] ?? [];
  const devices = data?.[1] ?? [];
  const staff = (data?.[2] ?? []).filter((p) => p.role === 'encargado' && p.is_active);

  function open(p?: CollectionPoint) {
    setEdit(p ? { ...p, opening_time: p.opening_time.slice(0, 5), closing_time: p.closing_time.slice(0, 5) } : emptyPoint());
    setDevIds(p?.accepted_devices?.map((a) => a.device_id) ?? []);
    setStaffIds(p?.collection_point_staff?.map((s) => s.user_id) ?? []);
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!edit) return;
    if (!edit.name.trim() || !edit.location?.trim()) return toast('error', 'Escribe el nombre y la ubicación.');
    if (!edit.days?.length) return toast('error', 'Elige al menos un día de atención.');
    setBusy(true);
    try { await api.savePoint(edit, devIds, staffIds); toast('ok', 'Punto guardado.'); setEdit(null); void reload(); }
    catch (err) { toast('error', errMsg(err)); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!del) return;
    try { const r = await api.deletePoint(del.id); toast('ok', r === 'eliminado' ? 'Punto eliminado.' : 'El punto tiene entregas registradas: se desactivó en lugar de eliminarse.'); setDel(null); void reload(); }
    catch (e) { toast('error', errMsg(e)); }
  }
  const set = <K extends keyof CollectionPoint>(k: K, v: CollectionPoint[K]) => setEdit((p) => p ? { ...p, [k]: v } : p);

  return (
    <div>
      <PageHeader title="Puntos de recolección" description="Crea puntos, define horarios, aparatos aceptados y encargados."
        actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => open()}>Nuevo punto</Button>} />
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading ? <Spinner /> : (
        <Table head={['Punto', 'Horario', 'Aparatos', 'Encargados', 'Estado', '']} empty={!points.length}>
          {points.map((p) => (
            <tr key={p.id}>
              <Td><p className="font-medium">{p.name}</p><p className="text-xs text-muted">{p.location}</p></Td>
              <Td className="whitespace-nowrap text-muted">{p.opening_time.slice(0, 5)}–{p.closing_time.slice(0, 5)} · {p.days.map((d) => DAY_LABELS[d]).join(' ')}</Td>
              <Td className="tabular-nums">{p.accepted_devices?.length ?? 0}</Td>
              <Td className="text-muted">{p.collection_point_staff?.map((s) => fullName(s.profiles ?? null)).join(', ') || '—'}</Td>
              <Td><Badge className={p.status === 'activo' ? 'border-brand-100 bg-brand-50 text-brand-800' : undefined}>{p.status}</Badge> {p.is_demo && <DemoBadge />}</Td>
              <Td className="whitespace-nowrap text-right">
                <button aria-label={`Editar ${p.name}`} className="rounded-md p-2 text-muted hover:bg-canvas hover:text-ink" onClick={() => open(p)}><Pencil className="h-4 w-4" /></button>
                <button aria-label={`Eliminar ${p.name}`} className="rounded-md p-2 text-muted hover:bg-red-50 hover:text-danger" onClick={() => setDel(p)}><Trash2 className="h-4 w-4" /></button>
              </Td>
            </tr>
          ))}
        </Table>
      )}

      <Modal wide open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar punto' : 'Nuevo punto'}
        footer={<><Button variant="secondary" onClick={() => setEdit(null)}>Cancelar</Button><Button type="submit" form="point-form" loading={busy}>Guardar punto</Button></>}>
        {edit && (
          <form id="point-form" onSubmit={save} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nombre" htmlFor="pn"><Input id="pn" value={edit.name} onChange={(e) => set('name', e.target.value)} /></Field>
              <Field label="Estado" htmlFor="ps"><Select id="ps" value={edit.status} onChange={(e) => set('status', e.target.value as CollectionPoint['status'])}><option value="activo">Activo</option><option value="mantenimiento">En mantenimiento</option><option value="inactivo">Inactivo</option></Select></Field>
            </div>
            <Field label="Ubicación" htmlFor="pl"><Input id="pl" value={edit.location} onChange={(e) => set('location', e.target.value)} /></Field>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Field label="Latitud" htmlFor="plat"><Input id="plat" type="number" step="0.00001" value={edit.latitude} onChange={(e) => set('latitude', Number(e.target.value))} /></Field>
              <Field label="Longitud" htmlFor="plng"><Input id="plng" type="number" step="0.00001" value={edit.longitude} onChange={(e) => set('longitude', Number(e.target.value))} /></Field>
              <Field label="Abre" htmlFor="po"><Input id="po" type="time" value={edit.opening_time} onChange={(e) => set('opening_time', e.target.value)} /></Field>
              <Field label="Cierra" htmlFor="pc"><Input id="pc" type="time" value={edit.closing_time} onChange={(e) => set('closing_time', e.target.value)} /></Field>
            </div>
            <div>
              <p className="mb-1.5 text-sm font-medium">Días de atención</p>
              <div className="flex flex-wrap gap-1.5">
                {ALL_DAYS.map((d) => {
                  const on = edit.days?.includes(d);
                  return <button type="button" key={d} onClick={() => set('days', on ? edit.days!.filter((x) => x !== d) : [...(edit.days ?? []), d])}
                    className={cx('h-9 w-12 rounded-lg border text-sm', on ? 'border-brand-900 bg-brand-900 text-white' : 'border-line bg-white')}>{DAY_LABELS[d]}</button>;
                })}
              </div>
            </div>
            <Field label="Descripción" htmlFor="pd"><Textarea id="pd" value={edit.description} onChange={(e) => set('description', e.target.value)} /></Field>
            <div>
              <p className="mb-1.5 text-sm font-medium">Aparatos aceptados</p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {devices.map((d) => (
                  <label key={d.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm">
                    <input type="checkbox" className="accent-brand-900" checked={devIds.includes(d.id)} onChange={(e) => setDevIds(e.target.checked ? [...devIds, d.id] : devIds.filter((x) => x !== d.id))} />{d.name}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-sm font-medium">Encargados asignados</p>
              {staff.length === 0 ? <p className="text-sm text-muted">No hay cuentas con rol encargado. Asigna el rol en Usuarios.</p> : (
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {staff.map((s) => (
                    <label key={s.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm">
                      <input type="checkbox" className="accent-brand-900" checked={staffIds.includes(s.id)} onChange={(e) => setStaffIds(e.target.checked ? [...staffIds, s.id] : staffIds.filter((x) => x !== s.id))} />{fullName(s)}
                    </label>
                  ))}
                </div>
              )}
            </div>
            <Checkbox checked={!!edit.is_demo} onChange={(v) => set('is_demo', v)} label="Ubicación de demostración" description="Se mostrará con la etiqueta «demo» para no confundirla con un punto oficial." />
          </form>
        )}
      </Modal>
      <Modal open={!!del} onClose={() => setDel(null)} title="¿Eliminar este punto?"
        footer={<><Button variant="secondary" onClick={() => setDel(null)}>Cancelar</Button><Button variant="danger" onClick={remove}>Eliminar</Button></>}>
        <p className="text-sm text-muted">Si el punto tiene entregas registradas no se borrará: quedará inactivo para conservar el historial.</p>
      </Modal>
    </div>
  );
}

// =====================================================================
// Encargados
// =====================================================================
export function AdminStaff() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => Promise.all([api.allProfiles(), api.points(), api.allStaffAssignments()]), []);
  const [edit, setEdit] = useState<Profile | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  const [promote, setPromote] = useState('');
  const [busy, setBusy] = useState(false);
  if (loading) return <Spinner />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  const [profiles, points, assign] = data!;
  const staff = profiles.filter((p) => p.role === 'encargado');
  const candidates = profiles.filter((p) => p.role === 'usuario' && p.is_active);

  async function doPromote() {
    if (!promote) return;
    setBusy(true);
    try { await api.setRole(promote, 'encargado'); toast('ok', 'Encargado registrado. Ahora asígnale sus puntos.'); setPromote(''); void reload(); }
    catch (e) { toast('error', errMsg(e)); } finally { setBusy(false); }
  }
  async function saveAssign() {
    if (!edit) return;
    setBusy(true);
    try { await api.setStaffPoints(edit.id, sel); toast('ok', 'Asignaciones guardadas.'); setEdit(null); void reload(); }
    catch (e) { toast('error', errMsg(e)); } finally { setBusy(false); }
  }

  return (
    <div>
      <PageHeader title="Encargados" description="Registra encargados y define qué puntos puede gestionar cada uno." />
      <Card className="mb-6 p-5">
        <p className="font-medium text-ink">Registrar un encargado</p>
        <p className="mt-1 text-sm text-muted">La persona debe crear su cuenta primero. Luego elígela aquí para darle el rol de encargado.</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Select value={promote} onChange={(e) => setPromote(e.target.value)} className="sm:max-w-sm">
            <option value="">Elegir usuario…</option>
            {candidates.map((p) => <option key={p.id} value={p.id}>{fullName(p)} · {p.email}</option>)}
          </Select>
          <Button onClick={doPromote} loading={busy} disabled={!promote}>Registrar como encargado</Button>
        </div>
      </Card>
      <Table head={['Encargado', 'Correo', 'Puntos asignados', '']} empty={!staff.length}>
        {staff.map((s) => {
          const mine = assign.filter((a) => a.user_id === s.id).map((a) => points.find((p) => p.id === a.point_id)?.name).filter(Boolean);
          return (
            <tr key={s.id}>
              <Td className="font-medium">{fullName(s)}</Td>
              <Td className="text-muted">{s.email}</Td>
              <Td>{mine.length ? mine.join(', ') : <span className="text-muted">Sin puntos</span>}</Td>
              <Td className="text-right"><Button size="sm" variant="secondary" onClick={() => { setEdit(s); setSel(assign.filter((a) => a.user_id === s.id).map((a) => a.point_id)); }}>Modificar asignación</Button></Td>
            </tr>
          );
        })}
      </Table>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={`Puntos de ${fullName(edit)}`}
        footer={<><Button variant="secondary" onClick={() => setEdit(null)}>Cancelar</Button><Button loading={busy} onClick={saveAssign}>Guardar</Button></>}>
        <div className="space-y-1.5">
          {points.map((p) => (
            <label key={p.id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2.5 text-sm">
              <input type="checkbox" className="accent-brand-900" checked={sel.includes(p.id)} onChange={(e) => setSel(e.target.checked ? [...sel, p.id] : sel.filter((x) => x !== p.id))} />
              <span className="flex-1">{p.name}</span>{p.status !== 'activo' && <Badge>{p.status}</Badge>}
            </label>
          ))}
        </div>
      </Modal>
    </div>
  );
}

// =====================================================================
// Comercios aliados
// =====================================================================
export function AdminPartners() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => api.partners(), []);
  const [edit, setEdit] = useState<(Partial<Partner> & { name: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!edit?.name.trim()) return toast('error', 'Escribe el nombre del comercio.');
    setBusy(true);
    try { await api.savePartner(edit); toast('ok', 'Comercio guardado.'); setEdit(null); void reload(); }
    catch (err) { toast('error', errMsg(err)); } finally { setBusy(false); }
  }
  async function upload(f?: File) {
    if (!f || !edit) return;
    setUploading(true);
    try { const url = await api.uploadLogo(f); setEdit({ ...edit, logo_url: url }); }
    catch (e) { toast('error', errMsg(e)); } finally { setUploading(false); }
  }
  async function toggle(p: Partner) {
    try { await api.savePartner({ id: p.id, name: p.name, is_active: !p.is_active }); void reload(); }
    catch (e) { toast('error', errMsg(e)); }
  }

  return (
    <div>
      <PageHeader title="Comercios aliados" description="Negocios donde los usuarios canjean sus EcoPuntos."
        actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setEdit({ name: '', description: '', address: '', is_active: true })}>Nuevo comercio</Button>} />
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading ? <Spinner /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(data ?? []).map((p) => (
            <Card key={p.id} className={cx('p-5', !p.is_active && 'opacity-60')}>
              <div className="flex items-start gap-3">
                <PartnerLogo name={p.name} url={p.logo_url} size={48} />
                <div className="min-w-0 flex-1"><p className="font-medium text-ink">{p.name}</p><p className="text-sm text-muted">{p.address}</p></div>
              </div>
              <p className="mt-3 text-sm text-muted">{p.description}</p>
              <div className="mt-4 flex items-center gap-2">
                <Button size="sm" variant="secondary" icon={<Pencil className="h-3.5 w-3.5" />} onClick={() => setEdit(p)}>Editar</Button>
                <Button size="sm" variant="ghost" onClick={() => toggle(p)}>{p.is_active ? 'Desactivar' : 'Activar'}</Button>
                {p.is_demo && <span className="ml-auto"><DemoBadge /></span>}
              </div>
            </Card>
          ))}
        </div>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar comercio' : 'Nuevo comercio'}
        footer={<><Button variant="secondary" onClick={() => setEdit(null)}>Cancelar</Button><Button type="submit" form="partner-form" loading={busy}>Guardar</Button></>}>
        {edit && (
          <form id="partner-form" onSubmit={save} className="space-y-4">
            <div className="flex items-center gap-4">
              <PartnerLogo name={edit.name || 'Nuevo'} url={edit.logo_url} size={56} />
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm hover:bg-canvas">
                <Upload className="h-4 w-4" />{uploading ? 'Subiendo…' : 'Cargar logotipo'}
                <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
              </label>
            </div>
            <Field label="Nombre" htmlFor="cn"><Input id="cn" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Dirección" htmlFor="ca"><Input id="ca" value={edit.address ?? ''} onChange={(e) => setEdit({ ...edit, address: e.target.value })} /></Field>
            <Field label="Descripción" htmlFor="cd"><Textarea id="cd" value={edit.description ?? ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
            <Checkbox checked={edit.is_active ?? true} onChange={(v) => setEdit({ ...edit, is_active: v })} label="Comercio activo" />
          </form>
        )}
      </Modal>
    </div>
  );
}

// =====================================================================
// Cupones y canjes
// =====================================================================
export function AdminCoupons() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync(() => Promise.all([api.coupons(), api.partners(), api.allRedemptions()]), []);
  const [tab, setTab] = useState<'cupones' | 'canjes'>('cupones');
  const [edit, setEdit] = useState<(Partial<Coupon> & { title: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const coupons = data?.[0] ?? [];
  const partners = data?.[1] ?? [];
  const reds = data?.[2] ?? [];

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!edit) return;
    if (!edit.title.trim() || !edit.partner_id || !edit.benefit?.trim()) return toast('error', 'Completa título, comercio y beneficio.');
    if (!edit.cost_points || edit.cost_points < 1) return toast('error', 'El costo debe ser mayor que cero.');
    setBusy(true);
    try { await api.saveCoupon(edit); toast('ok', 'Cupón guardado.'); setEdit(null); void reload(); }
    catch (err) { toast('error', errMsg(err)); } finally { setBusy(false); }
  }
  async function markUsed(id: string) {
    try { await api.markRedemptionUsed(id); toast('ok', 'Cupón marcado como usado.'); void reload(); } catch (e) { toast('error', errMsg(e)); }
  }
  const nextMonth = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);

  return (
    <div>
      <PageHeader title="Cupones" description="Recompensas disponibles y canjes realizados."
        actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setEdit({ title: '', description: '', benefit: '', cost_points: 100, expires_at: nextMonth, conditions: '', stock: null, is_active: true, partner_id: partners[0]?.id })}>Nuevo cupón</Button>} />
      <div className="mb-4"><Segmented value={tab} onChange={setTab} options={[{ value: 'cupones', label: `Cupones (${coupons.length})` }, { value: 'canjes', label: `Canjes (${reds.length})` }]} /></div>
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading ? <Spinner /> : tab === 'cupones' ? (
        <Table head={['Cupón', 'Comercio', 'Costo', 'Vence', 'Disponibles', 'Estado', '']} empty={!coupons.length}>
          {coupons.map((c) => (
            <tr key={c.id}>
              <Td><p className="font-medium">{c.title}</p><p className="text-xs text-muted">{c.benefit}</p></Td>
              <Td className="text-muted">{c.partners?.name}</Td>
              <Td className="tabular-nums">{c.cost_points} pts</Td>
              <Td className="whitespace-nowrap text-muted">{fmtDate(c.expires_at)}</Td>
              <Td className="tabular-nums">{c.stock ?? 'Sin límite'}</Td>
              <Td>{c.is_active ? <Badge className="border-brand-100 bg-brand-50 text-brand-800">Activo</Badge> : <Badge>Inactivo</Badge>}</Td>
              <Td className="text-right"><button aria-label={`Editar ${c.title}`} className="rounded-md p-2 text-muted hover:bg-canvas" onClick={() => setEdit(c)}><Pencil className="h-4 w-4" /></button></Td>
            </tr>
          ))}
        </Table>
      ) : (
        <>
          <div className="mb-3 flex justify-end"><Button size="sm" variant="secondary" icon={<Download className="h-4 w-4" />} disabled={!reds.length}
            onClick={() => downloadCsv('ecocanje-canjes.csv', reds.map((r) => ({ fecha: r.created_at, codigo: r.code, cupon: r.coupons?.title, comercio: r.coupons?.partners?.name, usuario: fullName(r.profiles), correo: r.profiles?.email, puntos: r.points_spent, estado: r.status })))}>Exportar CSV</Button></div>
          <Table head={['Fecha', 'Código', 'Cupón', 'Usuario', 'Puntos', 'Estado', '']} empty={!reds.length}>
            {reds.map((r) => (
              <tr key={r.id}>
                <Td className="whitespace-nowrap text-muted">{fmtDateTime(r.created_at)}</Td>
                <Td className="font-mono text-xs">{r.code}</Td>
                <Td>{r.coupons?.title} <span className="text-muted">· {r.coupons?.partners?.name}</span></Td>
                <Td className="text-muted">{fullName(r.profiles)}</Td>
                <Td className="tabular-nums">{r.points_spent}</Td>
                <Td><Badge>{r.status}</Badge></Td>
                <Td className="text-right">{r.status === 'activo' && <Button size="sm" variant="ghost" onClick={() => markUsed(r.id)}>Marcar usado</Button>}</Td>
              </tr>
            ))}
          </Table>
        </>
      )}
      <Modal wide open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Editar cupón' : 'Nuevo cupón'}
        footer={<><Button variant="secondary" onClick={() => setEdit(null)}>Cancelar</Button><Button type="submit" form="coupon-form" loading={busy}>Guardar cupón</Button></>}>
        {edit && (
          <form id="coupon-form" onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Título" htmlFor="ct"><Input id="ct" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></Field></div>
            <Field label="Comercio" htmlFor="cp"><Select id="cp" value={edit.partner_id} onChange={(e) => setEdit({ ...edit, partner_id: e.target.value })}>{partners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
            <Field label="Beneficio" htmlFor="cb"><Input id="cb" value={edit.benefit ?? ''} onChange={(e) => setEdit({ ...edit, benefit: e.target.value })} placeholder="Ej.: 20 % de descuento" /></Field>
            <Field label="Costo en EcoPuntos" htmlFor="cc"><Input id="cc" type="number" min={1} value={edit.cost_points ?? ''} onChange={(e) => setEdit({ ...edit, cost_points: Number(e.target.value) })} /></Field>
            <Field label="Fecha de vencimiento" htmlFor="ce"><Input id="ce" type="date" value={edit.expires_at ?? ''} onChange={(e) => setEdit({ ...edit, expires_at: e.target.value })} /></Field>
            <Field label="Cantidad disponible" htmlFor="cs" hint="Déjalo vacío si no tiene límite."><Input id="cs" type="number" min={0} value={edit.stock ?? ''} onChange={(e) => setEdit({ ...edit, stock: e.target.value === '' ? null : Number(e.target.value) })} /></Field>
            <div className="flex items-end"><Checkbox checked={edit.is_active ?? true} onChange={(v) => setEdit({ ...edit, is_active: v })} label="Cupón activo" /></div>
            <div className="sm:col-span-2"><Field label="Descripción" htmlFor="cdes"><Textarea id="cdes" value={edit.description ?? ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field></div>
            <div className="sm:col-span-2"><Field label="Condiciones de uso" htmlFor="ccon"><Textarea id="ccon" value={edit.conditions ?? ''} onChange={(e) => setEdit({ ...edit, conditions: e.target.value })} /></Field></div>
          </form>
        )}
      </Modal>
    </div>
  );
}

// =====================================================================
// Entregas
// =====================================================================
export function AdminDeliveries() {
  const { data, loading, error, reload } = useAsync(() => Promise.all([api.allDeliveries(), api.points()]), []);
  const [status, setStatus] = useState<'' | DeliveryStatus>('');
  const [point, setPoint] = useState('');
  const [q, setQ] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [view, setView] = useState<Delivery | null>(null);
  const list = (data?.[0] ?? []).filter((d) =>
    (!status || d.status === status) && (!point || d.point_id === point) &&
    (!q || `${fullName(d.profiles)} ${d.profiles?.email}`.toLowerCase().includes(q.toLowerCase())) &&
    (!from || d.created_at.slice(0, 10) >= from) && (!to || d.created_at.slice(0, 10) <= to));

  return (
    <div>
      <PageHeader title="Entregas" description="Todas las entregas registradas, con filtros por fecha, usuario, punto y estado."
        actions={<Button variant="secondary" icon={<Download className="h-4 w-4" />} disabled={!list.length}
          onClick={() => downloadCsv('ecocanje-entregas.csv', list.map((d) => ({ fecha: d.created_at, usuario: fullName(d.profiles), correo: d.profiles?.email, punto: d.collection_points?.name, aparato: d.electronic_devices?.name, cantidad: d.quantity, kg: d.estimated_weight_kg, estado: STATUS_LABEL[d.status], ecopuntos: d.points_awarded, validada: d.validated_at ?? '', demo: d.is_demo ? 'sí' : 'no' })))}>Exportar CSV</Button>} />
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2"><Search className="absolute left-3 top-3 h-4 w-4 text-muted" /><Input className="pl-9" placeholder="Buscar usuario" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Select value={point} onChange={(e) => setPoint(e.target.value)}><option value="">Todos los puntos</option>{(data?.[1] ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value as DeliveryStatus | '')}><option value="">Todos los estados</option>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <div className="flex gap-2"><Input type="date" aria-label="Desde" value={from} onChange={(e) => setFrom(e.target.value)} /><Input type="date" aria-label="Hasta" value={to} onChange={(e) => setTo(e.target.value)} /></div>
      </div>
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading ? <Spinner /> : (
        <>
          <p className="mb-2 text-sm text-muted">{list.length} entregas</p>
          <Table head={['Fecha', 'Usuario', 'Aparato', 'Punto', 'Estado', 'EcoPuntos']} empty={!list.length}>
            {list.slice(0, 300).map((d) => (
              <tr key={d.id} className="cursor-pointer hover:bg-canvas" onClick={() => setView(d)}>
                <Td className="whitespace-nowrap text-muted">{fmtDateTime(d.created_at)}</Td>
                <Td>{fullName(d.profiles)}</Td>
                <Td>{d.quantity} × {d.electronic_devices?.name}</Td>
                <Td className="text-muted">{d.collection_points?.name}</Td>
                <Td><StatusBadge status={d.status} /></Td>
                <Td className="tabular-nums">{d.points_awarded || '—'}</Td>
              </tr>
            ))}
          </Table>
          {list.length > 300 && <p className="mt-2 text-xs text-muted">Se muestran 300 de {list.length}. Exporta el CSV para ver todas.</p>}
        </>
      )}
      <Modal open={!!view} onClose={() => setView(null)} title="Detalle de la entrega">
        {view && (
          <dl className="grid grid-cols-2 gap-y-3 text-sm">
            <dt className="text-muted">Usuario</dt><dd>{fullName(view.profiles)}</dd>
            <dt className="text-muted">Aparato</dt><dd>{view.quantity} × {view.electronic_devices?.name}</dd>
            <dt className="text-muted">Punto</dt><dd>{view.collection_points?.name}</dd>
            <dt className="text-muted">Estado</dt><dd><StatusBadge status={view.status} /></dd>
            <dt className="text-muted">Peso estimado</dt><dd>{fmtNum(view.estimated_weight_kg, 2)} kg</dd>
            <dt className="text-muted">EcoPuntos</dt><dd>{view.points_awarded}</dd>
            <dt className="text-muted">Registrada</dt><dd>{fmtDateTime(view.created_at)}</dd>
            <dt className="text-muted">Validada</dt><dd>{fmtDateTime(view.validated_at)}</dd>
            {view.rejection_reason && <><dt className="text-muted">Motivo</dt><dd>{view.rejection_reason}</dd></>}
            {view.notes && <><dt className="text-muted">Notas</dt><dd>{view.notes}</dd></>}
          </dl>
        )}
      </Modal>
    </div>
  );
}

// =====================================================================
// EcoPuntos por aparato (tabla configurable)
// =====================================================================
export function AdminDevices() {
  const toast = useToast();
  const { data, loading, error, reload, setData } = useAsync(() => api.devices(true), []);
  const [savingId, setSavingId] = useState<number | null>(null);
  async function save(d: Device) {
    if (d.points_per_unit < 1 || d.avg_weight_kg <= 0) return toast('error', 'Los puntos y el peso deben ser mayores que cero.');
    setSavingId(d.id);
    try { await api.saveDevice({ id: d.id, points_per_unit: d.points_per_unit, avg_weight_kg: d.avg_weight_kg, is_active: d.is_active }); toast('ok', `${d.name} actualizado.`); }
    catch (e) { toast('error', errMsg(e)); } finally { setSavingId(null); }
  }
  const upd = (id: number, patch: Partial<Device>) => setData((data ?? []).map((d) => d.id === id ? { ...d, ...patch } : d));
  return (
    <div>
      <PageHeader title="EcoPuntos por aparato" description="Define cuántos puntos recibe cada tipo de aparato y su peso promedio para estimar los kilos. Los cambios aplican a las validaciones futuras." />
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading ? <Spinner /> : (
        <Table head={['Aparato', 'EcoPuntos por unidad', 'Peso promedio (kg)', 'Activo', '']}>
          {(data ?? []).map((d) => (
            <tr key={d.id}>
              <Td><p className="font-medium">{d.name}</p><p className="text-xs text-muted">{d.category}</p></Td>
              <Td><Input type="number" min={1} className="h-9 w-28" value={d.points_per_unit} onChange={(e) => upd(d.id, { points_per_unit: Number(e.target.value) })} /></Td>
              <Td><Input type="number" min={0.01} step={0.01} className="h-9 w-28" value={d.avg_weight_kg} onChange={(e) => upd(d.id, { avg_weight_kg: Number(e.target.value) })} /></Td>
              <Td><input type="checkbox" className="h-4 w-4 accent-brand-900" checked={d.is_active} onChange={(e) => upd(d.id, { is_active: e.target.checked })} aria-label={`${d.name} activo`} /></Td>
              <Td className="text-right"><Button size="sm" variant="secondary" loading={savingId === d.id} onClick={() => save(d)}>Guardar</Button></Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

// =====================================================================
// Reportes
// =====================================================================
export function AdminReports() {
  const { data, loading, error, reload } = useAdminData();
  const [period, setPeriod] = useState<Period>('90');
  const r = useMemo(() => {
    if (!data) return null;
    const [dels, , reds, points, devices] = data;
    const d = dels.filter((x) => inPeriod(x.created_at, period));
    const ok = d.filter((x) => x.status === 'validada');
    const kg = ok.reduce((s, x) => s + Number(x.estimated_weight_kg), 0);
    const months = Object.entries(d.reduce<Record<string, { entregas: number; kg: number }>>((a, x) => {
      const k = monthKey(x.created_at); a[k] = a[k] ?? { entregas: 0, kg: 0 }; a[k].entregas++; if (x.status === 'validada') a[k].kg += Number(x.estimated_weight_kg); return a;
    }, {})).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => ({ mes: monthLabel(k), entregas: v.entregas, kg: Math.round(v.kg * 10) / 10 }));
    const byDevice = devices.map((dv) => ({ name: dv.name, value: ok.filter((x) => x.device_id === dv.id).reduce((s, x) => s + x.quantity, 0) })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value);
    const byPoint = points.map((p) => ({
      name: p.name.replace(' (demo)', ''), entregas: ok.filter((x) => x.point_id === p.id).length,
      kg: Math.round(ok.filter((x) => x.point_id === p.id).reduce((s, x) => s + Number(x.estimated_weight_kg), 0) * 10) / 10
    })).sort((a, b) => b.kg - a.kg);
    const redsP = reds.filter((x) => inPeriod(x.created_at, period));
    return {
      d, ok, kg, months, byDevice, byPoint, redsP,
      users: new Set(d.map((x) => x.user_id)).size,
      pts: ok.reduce((s, x) => s + x.points_awarded, 0),
      spent: redsP.reduce((s, x) => s + x.points_spent, 0)
    };
  }, [data, period]);

  if (loading) return <Spinner />;
  if (error || !r) return <ErrorBox message={error ?? 'Sin datos'} onRetry={reload} />;

  function exportAll() {
    downloadCsv(`ecocanje-reporte-${period}.csv`, [
      ...r!.months.map((m) => ({ seccion: 'Por mes', nombre: m.mes, entregas: m.entregas, kg: m.kg, unidades: '' })),
      ...r!.byPoint.map((p) => ({ seccion: 'Por punto', nombre: p.name, entregas: p.entregas, kg: p.kg, unidades: '' })),
      ...r!.byDevice.map((x) => ({ seccion: 'Por aparato', nombre: x.name, entregas: '', kg: '', unidades: x.value })),
      { seccion: 'Totales', nombre: 'Kg recolectados', entregas: r!.ok.length, kg: Math.round(r!.kg * 10) / 10, unidades: '' },
      { seccion: 'Totales', nombre: 'EcoPuntos otorgados', entregas: '', kg: '', unidades: r!.pts },
      { seccion: 'Totales', nombre: 'Cupones canjeados', entregas: '', kg: '', unidades: r!.redsP.length },
      { seccion: 'Totales', nombre: 'Usuarios activos', entregas: '', kg: '', unidades: r!.users }
    ]);
  }

  return (
    <div>
      <PageHeader title="Reportes" description="Resultados del programa calculados con las entregas y canjes registrados."
        actions={<><Segmented value={period} onChange={setPeriod} options={[{ value: '30', label: '30 días' }, { value: '90', label: '90 días' }, { value: '365', label: '12 meses' }, { value: 'all', label: 'Todo' }]} />
          <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={exportAll}>Exportar CSV</Button></>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat tone="dark" label="Kg recolectados" value={fmtNum(r.kg, 1)} unit="kg" />
        <Stat label="Entregas validadas" value={fmtNum(r.ok.length)} hint={`de ${r.d.length} registradas`} />
        <Stat label="Usuarios activos" value={fmtNum(r.users)} />
        <Stat label="EcoPuntos distribuidos" value={fmtNum(r.pts)} />
        <Stat label="Cupones canjeados" value={fmtNum(r.redsP.length)} hint={`${fmtNum(r.spent)} pts usados`} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <p className="font-medium text-ink">Entregas por mes</p>
          <div className="mt-4 h-64"><ResponsiveContainer>
            <BarChart data={r.months} margin={{ left: -16, right: 8, top: 8 }}>
              <CartesianGrid stroke="#E4EAE5" vertical={false} />
              <XAxis dataKey="mes" tickLine={false} axisLine={false} fontSize={12} stroke="#69746D" />
              <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="#69746D" allowDecimals={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#E8F0EA' }} />
              <Bar dataKey="entregas" name="Entregas" fill="#17352A" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer></div>
        </Card>
        <Card className="p-5">
          <p className="font-medium text-ink">Dispositivos más reciclados</p>
          <div className="mt-2 flex flex-col items-center gap-4 sm:flex-row">
            <div className="h-56 w-full sm:w-1/2"><ResponsiveContainer>
              <PieChart>
                <Pie data={r.byDevice} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={2} stroke="none">
                  {r.byDevice.map((_, i) => <Cell key={i} fill={CHART[i % CHART.length]} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v} unidades`, '']} />
              </PieChart>
            </ResponsiveContainer></div>
            <ul className="w-full space-y-1.5 text-sm sm:w-1/2">
              {r.byDevice.slice(0, 6).map((x, i) => (
                <li key={x.name} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: CHART[i % CHART.length] }} /><span className="flex-1 truncate">{x.name}</span><span className="tabular-nums text-muted">{x.value}</span></li>
              ))}
            </ul>
          </div>
        </Card>
        <Card className="p-5 lg:col-span-2">
          <p className="font-medium text-ink">Rendimiento por punto de recolección (kg)</p>
          <div className="mt-4" style={{ height: Math.max(200, r.byPoint.length * 44) }}><ResponsiveContainer>
            <BarChart data={r.byPoint} layout="vertical" margin={{ left: 8, right: 24 }}>
              <CartesianGrid stroke="#E4EAE5" horizontal={false} />
              <XAxis type="number" tickLine={false} axisLine={false} fontSize={12} stroke="#69746D" />
              <YAxis type="category" dataKey="name" width={150} tickLine={false} axisLine={false} fontSize={12} stroke="#202923" />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#E8F0EA' }} formatter={(v, n) => [n === 'kg' ? `${v} kg` : v, n === 'kg' ? 'Kg' : 'Entregas']} />
              <Bar dataKey="kg" fill="#315C48" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer></div>
        </Card>
      </div>
      {data?.[0].some((x) => x.is_demo) && <p className="mt-4 flex items-center gap-2 text-xs text-muted"><DemoBadge />Los reportes incluyen entregas de demostración.</p>}
    </div>
  );
}
