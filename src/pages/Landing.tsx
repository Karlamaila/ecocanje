import { Link } from 'react-router-dom';
import { ArrowRight, Building2, GraduationCap, Leaf, MapPin, QrCode, Recycle, ScanLine, Store, Gift, Smartphone, Laptop, BatteryWarning, Cable } from 'lucide-react';
import { api } from '@/lib/api';
import { useAsync } from '@/lib/useAsync';
import { daysText, fmtNum, fmtTime } from '@/lib/format';
import { DemoBadge, PartnerLogo } from '@/components/ui';

function PhonePreview() {
  return (
    <div className="relative mx-auto w-[290px] sm:w-[310px]" aria-hidden>
      <div className="rounded-[42px] border-[10px] border-brand-950 bg-canvas shadow-lift">
        <div className="mx-auto mt-2 h-5 w-24 rounded-full bg-brand-950" />
        <div className="space-y-4 px-5 pb-6 pt-4">
          <div className="flex items-center justify-between">
            <p className="text-[15px] text-ink">Hola, <span className="font-semibold">María</span></p>
            <span className="rounded-md bg-brand-50 px-2 py-0.5 text-[10px] font-medium text-brand-800">UNIBE</span>
          </div>
          <div className="flex items-end gap-4">
            <div>
              <p className="text-[54px] font-semibold leading-none tracking-tightest text-ink">6.4<span className="text-2xl">kg</span></p>
              <p className="mt-1 text-xs text-muted">reciclados este cuatrimestre</p>
            </div>
            <div className="mb-1 space-y-1.5 border-l border-line pl-3">
              <p className="text-lg font-semibold leading-none tabular-nums">1,240</p><p className="text-[10px] text-muted">EcoPuntos</p>
              <p className="text-lg font-semibold leading-none tabular-nums">14</p><p className="text-[10px] text-muted">entregas</p>
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium text-ink">Puntos cerca de ti</p>
            <div className="relative h-28 overflow-hidden rounded-xl bg-[#E9EEEA]">
              <svg viewBox="0 0 260 112" className="absolute inset-0 h-full w-full">
                <path d="M0 70 C60 60 90 95 150 80 S230 40 260 50" stroke="#fff" strokeWidth="10" fill="none" />
                <path d="M40 0 L70 112 M180 0 L160 112" stroke="#fff" strokeWidth="6" />
                <rect x="88" y="18" width="46" height="28" rx="4" fill="#DCE4DE" /><rect x="190" y="64" width="40" height="30" rx="4" fill="#DCE4DE" />
              </svg>
              {[[62, 40], [128, 62], [196, 30], [214, 84]].map(([x, y], i) => (
                <span key={i} className="absolute h-3 w-3 rounded-full border-2 border-white bg-brand-900" style={{ left: x, top: y }} />
              ))}
              <span className="absolute h-4 w-4 rounded-full border-[3px] border-lime-400 bg-brand-900" style={{ left: 120, top: 30 }} />
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium text-ink">¿Qué vas a reciclar?</p>
            <div className="grid grid-cols-4 gap-2">
              {[Smartphone, Laptop, BatteryWarning, Cable].map((I, i) => (
                <div key={i} className="flex aspect-square items-center justify-center rounded-xl border border-line bg-white"><I className="h-5 w-5 text-brand-800" /></div>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-around rounded-2xl border border-line bg-white py-2">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-900" />
            <span className="-mt-6 flex h-11 w-11 items-center justify-center rounded-xl bg-lime-400"><ScanLine className="h-5 w-5 text-brand-950" /></span>
            <span className="h-1.5 w-1.5 rounded-full bg-line" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  const { data } = useAsync(() => Promise.all([api.publicStats(), api.points(), api.partners(), api.coupons()]), []);
  const stats = data?.[0];
  const points = data?.[1] ?? [];
  const partners = data?.[2] ?? [];
  const coupons = data?.[3] ?? [];

  return (
    <main>
      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:pb-24 lg:pt-20">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-xs text-muted">
            <Leaf className="h-3.5 w-3.5 text-brand-700" /> Programa de reciclaje electrónico de UNIBE
          </p>
          <h1 className="mt-5 text-[40px] font-semibold leading-[1.04] tracking-tightest text-ink sm:text-6xl">
            Ese celular en tu gaveta todavía vale algo.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
            Llévalo a un punto de recolección del campus, valida la entrega con un código QR y recibe EcoPuntos para canjear en comercios aliados.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/registro" className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-brand-900 px-6 text-[15px] font-medium text-white hover:bg-brand-800">
              Crear mi cuenta <ArrowRight className="h-4 w-4" />
            </Link>
            <Link to="/mapa" className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-line bg-white px-6 text-[15px] font-medium text-ink hover:border-brand-700/40">
              <MapPin className="h-4 w-4" /> Ver puntos de recolección
            </Link>
          </div>
          <p className="mt-4 text-sm text-muted">¿Ya tienes cuenta? <Link to="/login" className="font-medium text-brand-700 hover:underline">Inicia sesión</Link></p>
        </div>
        <PhonePreview />
      </section>

      {/* Cifras */}
      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <dl className="grid grid-cols-2 gap-y-8 sm:grid-cols-4">
            {[
              { v: fmtNum(stats?.kg_collected, 1), u: 'kg', l: 'de residuos electrónicos recolectados' },
              { v: fmtNum(stats?.deliveries), u: '', l: 'entregas validadas' },
              { v: fmtNum(stats?.points_awarded), u: '', l: 'EcoPuntos otorgados' },
              { v: fmtNum(stats?.active_points), u: '', l: 'puntos abiertos en el campus' }
            ].map((s) => (
              <div key={s.l} className="pr-4">
                <dt className="sr-only">{s.l}</dt>
                <dd className="text-4xl font-semibold tracking-tightest tabular-nums text-ink sm:text-5xl">{stats ? s.v : '—'}<span className="ml-1 text-lg text-muted">{s.u}</span></dd>
                <p className="mt-1 text-sm text-muted">{s.l}</p>
              </div>
            ))}
          </dl>
          {stats?.includes_demo && <p className="mt-6 flex items-center gap-2 text-xs text-muted"><DemoBadge /> Las cifras incluyen entregas de demostración del proyecto.</p>}
        </div>
      </section>

      {/* Cómo funciona */}
      <section id="como-funciona" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
        <h2 className="max-w-xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Reciclar te toma tres pasos y menos de cinco minutos</h2>
        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            { icon: <MapPin className="h-5 w-5" />, t: 'Elige dónde y qué entregas', d: 'Busca un punto en el mapa y consulta la guía para preparar tu aparato y borrar tus datos.' },
            { icon: <QrCode className="h-5 w-5" />, t: 'Registra la entrega y muestra el QR', d: 'La app genera un código único. El encargado del punto lo escanea y revisa el aparato.' },
            { icon: <Gift className="h-5 w-5" />, t: 'Recibe EcoPuntos y canjéalos', d: 'Los puntos llegan a tu cuenta al validarse la entrega y los cambias por cupones.' }
          ].map((s, i) => (
            <li key={s.t} className="rounded-card border border-line bg-white p-6">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-800">{s.icon}</span>
                <span className="text-sm tabular-nums text-muted">Paso {i + 1}</span>
              </div>
              <h3 className="mt-5 text-lg font-semibold text-ink">{s.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Beneficios */}
      <section className="bg-brand-900 text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Menos residuos en la basura, más datos para decidir</h2>
            <p className="mt-4 text-brand-100">En República Dominicana se generan miles de toneladas de residuos electrónicos al año y la mayoría termina en vertederos. EcoCanje convierte la intención de reciclar en entregas que se pueden medir.</p>
          </div>
          <div className="grid gap-px overflow-hidden rounded-card bg-white/10 sm:grid-cols-2">
            {[
              { i: <GraduationCap className="h-5 w-5" />, t: 'Para estudiantes y docentes', d: 'Saben dónde llevar sus aparatos y reciben algo a cambio.' },
              { i: <Building2 className="h-5 w-5" />, t: 'Para la universidad', d: 'Kilos, entregas y participación en tiempo real para sus reportes de sostenibilidad.' },
              { i: <Store className="h-5 w-5" />, t: 'Para los comercios aliados', d: 'Visibilidad frente a la comunidad universitaria y nuevas visitas.' },
              { i: <Recycle className="h-5 w-5" />, t: 'Para el ambiente', d: 'Baterías y metales fuera del suelo y del agua, gestionados por un gestor autorizado.' }
            ].map((b) => (
              <div key={b.t} className="bg-brand-900 p-6">
                <span className="text-lime-400">{b.i}</span>
                <h3 className="mt-4 font-semibold">{b.t}</h3>
                <p className="mt-1.5 text-sm text-brand-100">{b.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Puntos */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="max-w-lg text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Puntos de recolección en el campus</h2>
          <Link to="/mapa" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">Abrir el mapa <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {points.slice(0, 6).map((p) => (
            <Link to="/mapa" key={p.id} className="group rounded-card border border-line bg-white p-5 transition-colors hover:border-brand-700/40">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-ink">{p.name}</h3>
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${p.status === 'activo' ? 'bg-brand-700' : 'bg-gray-300'}`} />
              </div>
              <p className="mt-1 text-sm text-muted">{p.location}</p>
              <p className="mt-4 text-sm text-ink">{fmtTime(p.opening_time)} – {fmtTime(p.closing_time)} <span className="text-muted">· {daysText(p.days)}</span></p>
            </Link>
          ))}
        </div>
      </section>

      {/* Aliados */}
      <section id="aliados" className="scroll-mt-20 border-t border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Canjea tus EcoPuntos aquí</h2>
          <p className="mt-3 max-w-xl text-muted">Comercios cerca del campus que ofrecen descuentos a quienes reciclan.</p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {partners.map((p) => {
              const best = coupons.filter((c) => c.partner_id === p.id).sort((a, b) => a.cost_points - b.cost_points)[0];
              return (
                <div key={p.id} className="rounded-card border border-line p-5">
                  <div className="flex items-center gap-3">
                    <PartnerLogo name={p.name} url={p.logo_url} />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{p.name}</p>
                      <p className="truncate text-xs text-muted">{p.address}</p>
                    </div>
                  </div>
                  {best && <p className="mt-4 text-sm text-ink">{best.title} <span className="text-muted">desde {best.cost_points} pts</span></p>}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Llamado final */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-card bg-lime-400 p-8 sm:flex-row sm:items-center sm:p-12">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight text-brand-950">Tu primera entrega vale desde 10 EcoPuntos</h2>
            <p className="mt-2 text-brand-900/80">Crea tu cuenta con tu correo y registra tu entrega en un minuto.</p>
          </div>
          <Link to="/registro" className="inline-flex h-12 shrink-0 items-center gap-2 rounded-lg bg-brand-900 px-6 text-[15px] font-medium text-white hover:bg-brand-800">
            Crear mi cuenta <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
