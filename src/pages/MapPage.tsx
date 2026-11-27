import { lazy, Suspense, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, CalendarDays, MapPin, CheckCircle2, Wrench, CircleSlash } from 'lucide-react';
import { api } from '@/lib/api';
import { useAsync } from '@/lib/useAsync';
import { daysText, fmtTime } from '@/lib/format';
import type { CollectionPoint, Device } from '@/lib/types';
import { Badge, DemoBadge, ErrorBox, PageHeader, Select, Spinner, cx } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';

const PointsMap = lazy(() => import('@/components/PointsMap'));

const STATUS = {
  activo: { label: 'Abierto para entregas', icon: <CheckCircle2 className="h-3.5 w-3.5" />, cls: 'border-brand-100 bg-brand-50 text-brand-800' },
  mantenimiento: { label: 'En mantenimiento', icon: <Wrench className="h-3.5 w-3.5" />, cls: 'border-amber-200 bg-amber-50 text-amber-800' },
  inactivo: { label: 'Cerrado', icon: <CircleSlash className="h-3.5 w-3.5" />, cls: 'border-gray-200 bg-gray-50 text-gray-600' }
} as const;

export function PointDetail({ point, devices, inApp }: { point: CollectionPoint; devices: Device[]; inApp: boolean }) {
  const accepted = devices.filter((d) => point.accepted_devices?.some((a) => a.device_id === d.id));
  const st = STATUS[point.status];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge className={st.cls}>{st.icon}{st.label}</Badge>
        {point.is_demo && <DemoBadge />}
      </div>
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-ink">{point.name}</h2>
        <p className="mt-1 flex items-start gap-1.5 text-sm text-muted"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />{point.location}</p>
      </div>
      <p className="text-sm leading-relaxed text-ink/90">{point.description}</p>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-lg bg-canvas p-3">
          <dt className="flex items-center gap-1.5 text-xs text-muted"><Clock className="h-3.5 w-3.5" />Horario</dt>
          <dd className="mt-1 font-medium">{fmtTime(point.opening_time)} – {fmtTime(point.closing_time)}</dd>
        </div>
        <div className="rounded-lg bg-canvas p-3">
          <dt className="flex items-center gap-1.5 text-xs text-muted"><CalendarDays className="h-3.5 w-3.5" />Días</dt>
          <dd className="mt-1 font-medium">{daysText(point.days)}</dd>
        </div>
      </dl>
      <div>
        <p className="mb-2 text-sm font-medium text-ink">Aparatos que recibe</p>
        <div className="flex flex-wrap gap-1.5">
          {accepted.map((d) => <Badge key={d.id}>{d.name}</Badge>)}
          {!accepted.length && <span className="text-sm text-muted">Sin aparatos configurados.</span>}
        </div>
      </div>
      <p className="text-xs text-muted">Coordenadas: {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}{point.is_demo && ' · ubicación aproximada de demostración, no oficial'}</p>
      {point.status === 'activo' && (
        <Link to={inApp ? `/app/entregar?punto=${point.id}` : '/registro'}
          className="flex h-11 items-center justify-center rounded-lg bg-brand-900 text-sm font-medium text-white hover:bg-brand-800">
          {inApp ? 'Registrar una entrega aquí' : 'Crea tu cuenta para entregar aquí'}
        </Link>
      )}
    </div>
  );
}

export default function MapPage({ inApp = false }: { inApp?: boolean }) {
  const { session } = useAuth();
  const { data, error, loading, reload } = useAsync(() => Promise.all([api.points(), api.devices()]), []);
  const [selected, setSelected] = useState<string | null>(null);
  const [device, setDevice] = useState('');
  const [onlyOpen, setOnlyOpen] = useState(false);

  const points = data?.[0] ?? [];
  const devices = data?.[1] ?? [];
  const filtered = useMemo(() => points.filter((p) =>
    (!device || p.accepted_devices?.some((a) => a.device_id === Number(device))) && (!onlyOpen || p.status === 'activo')
  ), [points, device, onlyOpen]);
  const current = filtered.find((p) => p.id === selected) ?? null;

  const content = (
    <>
      <PageHeader title="Puntos de recolección" description="Elige un punto en el mapa para ver su horario y qué aparatos recibe." />
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading ? <Spinner /> : (
        <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Select value={device} onChange={(e) => { setDevice(e.target.value); setSelected(null); }} className="sm:w-64" aria-label="Filtrar por aparato">
              <option value="">Todos los aparatos</option>
              {devices.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} className="h-4 w-4 accent-brand-900" />
              Solo puntos abiertos
            </label>
            <span className="text-sm text-muted sm:ml-auto">{filtered.length} de {points.length} puntos</span>
          </div>
          <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
            <Suspense fallback={<div className="h-[420px] rounded-card border border-line bg-white" />}>
              <PointsMap points={filtered} selected={selected} onSelect={setSelected} height="min(62vh, 520px)" />
            </Suspense>
            <div className="rounded-card border border-line bg-white p-5">
              {current ? <PointDetail point={current} devices={devices} inApp={inApp && !!session} /> : (
                <ul className="divide-y divide-line">
                  {filtered.map((p) => (
                    <li key={p.id}>
                      <button onClick={() => setSelected(p.id)} className="flex w-full items-center gap-3 py-3 text-left">
                        <span className={cx('h-2.5 w-2.5 shrink-0 rounded-full', p.status === 'activo' ? 'bg-brand-700' : 'bg-gray-300')} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-ink">{p.name}</span>
                          <span className="block text-xs text-muted">{fmtTime(p.opening_time)} – {fmtTime(p.closing_time)} · {daysText(p.days)}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                  {!filtered.length && <li className="py-8 text-center text-sm text-muted">Ningún punto recibe ese aparato con los filtros actuales.</li>}
                </ul>
              )}
              {current && <button onClick={() => setSelected(null)} className="mt-4 text-sm font-medium text-brand-700 hover:underline">Ver todos los puntos</button>}
            </div>
          </div>
        </>
      )}
    </>
  );
  return inApp ? content : <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">{content}</main>;
}
