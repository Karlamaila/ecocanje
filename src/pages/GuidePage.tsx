import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BatteryWarning, Cable, Headphones, Keyboard, Laptop, Monitor, MonitorSmartphone, Package, PcCase, ShieldCheck,
  Smartphone, Tablet, TriangleAlert, Wrench, Recycle, MapPin, Database
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAsync } from '@/lib/useAsync';
import type { Device } from '@/lib/types';
import { ErrorBox, PageHeader, Spinner, cx } from '@/components/ui';

const ICONS: Record<string, typeof Smartphone> = {
  celular: Smartphone, tableta: Tablet, laptop: Laptop, desktop: PcCase, cargador: Cable, bateria: BatteryWarning,
  audifonos: Headphones, perifericos: Keyboard, monitor: Monitor, otros: MonitorSmartphone
};

function Step({ icon, title, children, tone }: { icon: React.ReactNode; title: string; children: React.ReactNode; tone?: 'warn' }) {
  return (
    <div className={cx('rounded-lg border p-4', tone === 'warn' ? 'border-amber-200 bg-amber-50/60' : 'border-line bg-white')}>
      <p className="flex items-center gap-2 text-sm font-medium text-ink">{icon}{title}</p>
      <div className="mt-1.5 text-sm leading-relaxed text-ink/80">{children}</div>
    </div>
  );
}

export default function GuidePage({ inApp = false }: { inApp?: boolean }) {
  const { data, error, loading, reload } = useAsync(() => Promise.all([api.devices(), api.points()]), []);
  const devices = data?.[0] ?? [];
  const points = data?.[1] ?? [];
  const [slug, setSlug] = useState<string | null>(null);
  const dev: Device | undefined = devices.find((d) => d.slug === slug) ?? devices[0];
  const where = useMemo(() => dev ? points.filter((p) => p.status === 'activo' && p.accepted_devices?.some((a) => a.device_id === dev.id)) : [], [dev, points]);

  const content = (
    <>
      <PageHeader title="¿Qué hago con esto?" description="Elige el aparato que quieres reciclar y te decimos cómo prepararlo, dónde llevarlo y cómo proteger tus datos." />
      {error && <ErrorBox message={error} onRetry={reload} />}
      {loading ? <Spinner /> : dev && (
        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-1 lg:gap-1 lg:overflow-visible lg:px-0" role="tablist" aria-label="Tipos de aparato">
            {devices.map((d) => {
              const Icon = ICONS[d.slug] ?? Package;
              const active = d.id === dev.id;
              return (
                <button key={d.id} role="tab" aria-selected={active} onClick={() => setSlug(d.slug)}
                  className={cx('flex shrink-0 items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors lg:border-transparent',
                    active ? 'border-brand-900 bg-brand-900 text-white' : 'border-line bg-white text-ink hover:bg-white lg:bg-transparent')}>
                  <Icon className="h-[18px] w-[18px] shrink-0" />
                  <span className="whitespace-nowrap">{d.name}</span>
                  <span className={cx('ml-auto hidden text-xs tabular-nums lg:inline', active ? 'text-lime-300' : 'text-muted')}>{d.points_per_unit} pts</span>
                </button>
              );
            })}
          </div>

          <article className="space-y-4">
            <div className="flex flex-col gap-4 rounded-card bg-brand-900 p-6 text-white sm:flex-row sm:items-center">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white/10">
                {(() => { const Icon = ICONS[dev.slug] ?? Package; return <Icon className="h-7 w-7 text-lime-400" />; })()}
              </div>
              <div className="flex-1">
                <h2 className="text-2xl font-semibold tracking-tight">{dev.name}</h2>
                <p className="mt-1 text-sm text-brand-100">{dev.waste_type}</p>
              </div>
              <div className="sm:text-right">
                <p className="text-3xl font-semibold tracking-tightest tabular-nums text-lime-400">{dev.points_per_unit}</p>
                <p className="text-xs text-brand-100">EcoPuntos por unidad</p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Step icon={<Recycle className="h-4 w-4 text-brand-700" />} title="¿Se puede reciclar?">
                {dev.recyclable ? 'Sí. Sus metales, plásticos y componentes se recuperan con un gestor autorizado.' : 'No se recicla por esta vía; consulta al encargado.'}
              </Step>
              <Step icon={<MapPin className="h-4 w-4 text-brand-700" />} title="Dónde entregarlo">
                {where.length ? where.map((p) => p.name).join(' · ') : 'Por ahora ningún punto abierto lo recibe.'}
              </Step>
              <Step icon={<Package className="h-4 w-4 text-brand-700" />} title="Cómo prepararlo">{dev.preparation}</Step>
              <Step icon={<ShieldCheck className="h-4 w-4 text-brand-700" />} title="Recomendaciones de seguridad">{dev.safety}</Step>
              <Step icon={<Database className="h-4 w-4 text-brand-700" />} title="Protege tus datos">
                {dev.data_protection}
                {dev.stores_data && <p className="mt-2 font-medium text-ink">Al registrar la entrega te pediremos confirmar que borraste tus datos.</p>}
              </Step>
              <Step icon={<Wrench className="h-4 w-4 text-brand-700" />} title="Si está dañado">{dev.damaged_advice}</Step>
            </div>

            {dev.has_battery && (
              <Step tone="warn" icon={<TriangleAlert className="h-4 w-4 text-amber-700" />} title="Contiene batería">
                Las baterías de litio pueden incendiarse si se golpean, perforan o calientan. No las tires a la basura común. Si la batería está inflada, no la presiones: colócala en una bolsa o caja rígida y entrégala cuanto antes.
              </Step>
            )}

            <Link to={inApp ? `/app/entregar?aparato=${dev.id}` : '/registro'}
              className="inline-flex h-11 items-center rounded-lg bg-brand-900 px-5 text-sm font-medium text-white hover:bg-brand-800">
              {inApp ? `Registrar entrega de ${dev.name.toLowerCase()}` : 'Crea tu cuenta para entregarlo'}
            </Link>
          </article>
        </div>
      )}
    </>
  );
  return inApp ? content : <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">{content}</main>;
}
