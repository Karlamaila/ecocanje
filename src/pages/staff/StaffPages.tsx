import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, CheckCircle2, Keyboard, ScanLine, XCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { useAsync, useOnline } from '@/lib/useAsync';
import { errMsg, fmtDateTime, fmtNum } from '@/lib/format';
import type { Delivery, DeliveryLookup } from '@/lib/types';
import { Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Stat, StatusBadge, Table, Td, Textarea, useToast } from '@/components/ui';

/** Puntos que gestiona el usuario: los asignados (encargado) o todos (admin). */
function useManagedPoints() {
  const { profile } = useAuth();
  return useAsync(async () => {
    if (!profile) return [] as { id: string; name: string }[];
    if (profile.role === 'admin') return (await api.points()).map((p) => ({ id: p.id, name: p.name }));
    return (await api.myStaffPoints(profile.id)).map((s) => ({ id: s.point_id, name: s.collection_points?.name ?? 'Punto' }));
  }, [profile?.id, profile?.role]);
}

export function StaffHome() {
  const points = useManagedPoints();
  const ids = (points.data ?? []).map((p) => p.id);
  const [filter, setFilter] = useState('');
  const dels = useAsync(() => api.staffDeliveries(ids), [ids.join(',')]);
  const list = (dels.data ?? []).filter((d) => !filter || d.point_id === filter);
  const pending = list.filter((d) => d.status === 'pendiente');
  const today = new Date().toDateString();
  const validatedToday = list.filter((d) => d.status === 'validada' && d.validated_at && new Date(d.validated_at).toDateString() === today);
  const kg = list.filter((d) => d.status === 'validada').reduce((s, d) => s + Number(d.estimated_weight_kg), 0);

  if (points.loading) return <Spinner />;
  if (!ids.length) return <Empty title="No tienes puntos asignados" description="Pide a un administrador que te asigne a un punto de recolección." />;

  return (
    <div>
      <PageHeader title="Panel del punto" description="Entregas por validar y resumen de tus puntos asignados."
        actions={<Link to="/encargado/escanear" className="inline-flex h-10 items-center gap-2 rounded-lg bg-lime-400 px-4 text-sm font-medium text-brand-950 hover:bg-lime-300"><ScanLine className="h-4 w-4" />Escanear QR</Link>} />
      {points.data!.length > 1 && (
        <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="mb-4 sm:w-72" aria-label="Filtrar por punto">
          <option value="">Todos mis puntos ({points.data!.length})</option>
          {points.data!.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      )}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat tone="dark" label="Por validar" value={pending.length} />
        <Stat label="Validadas hoy" value={validatedToday.length} />
        <Stat label="Kg recolectados" value={fmtNum(kg, 1)} unit="kg" />
        <Stat label="Entregas validadas" value={list.filter((d) => d.status === 'validada').length} />
      </div>
      <h2 className="mb-3 text-lg font-semibold text-ink">Entregas pendientes</h2>
      {dels.error && <ErrorBox message={dels.error} onRetry={dels.reload} />}
      {dels.loading ? <Spinner /> : pending.length === 0 ? <Empty title="No hay entregas pendientes" description="Cuando alguien registre una entrega en tus puntos aparecerá aquí." /> : (
        <Table head={['Aparato', 'Punto', 'Registrada', '']}>
          {pending.map((d) => (
            <tr key={d.id}>
              <Td><span className="font-medium">{d.quantity} × {d.electronic_devices?.name}</span></Td>
              <Td className="text-muted">{d.collection_points?.name}</Td>
              <Td className="text-muted">{fmtDateTime(d.created_at)}</Td>
              <Td className="text-right"><Link to={`/encargado/escanear?codigo=${d.code}`} className="text-sm font-medium text-brand-700 hover:underline">Revisar</Link></Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}

export function StaffScan() {
  const toast = useToast();
  const online = useOnline();
  const [params] = useSearchParams();
  const [scanning, setScanning] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const [found, setFound] = useState<DeliveryLookup | null>(null);
  const [lookupErr, setLookupErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [done, setDone] = useState<{ ok: boolean; text: string } | null>(null);
  const scanner = useRef<Html5Qrcode | null>(null);
  const handling = useRef(false);

  async function lookup(code: string) {
    setLookupErr(null); setDone(null); setFound(null);
    try {
      const d = await api.lookupDelivery(code);
      if (!d) setLookupErr('No encontramos una entrega con ese código en tus puntos asignados.');
      else setFound(d);
    } catch (e) { setLookupErr(errMsg(e)); }
  }

  useEffect(() => { const c = params.get('codigo'); if (c) void lookup(c); }, [params]);

  async function stopCamera() {
    try { if (scanner.current?.isScanning) await scanner.current.stop(); } catch { /* ya detenida */ }
    setScanning(false);
  }
  async function startCamera() {
    setCamError(null); setFound(null); setDone(null); setLookupErr(null);
    try {
      scanner.current = scanner.current ?? new Html5Qrcode('qr-reader', { verbose: false });
      setScanning(true);
      handling.current = false;
      await scanner.current.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 230, height: 230 } }, async (text) => {
        if (handling.current) return;
        handling.current = true;
        await stopCamera();
        await lookup(text);
      }, () => undefined);
    } catch (e) {
      setScanning(false);
      setCamError(/Permission|NotAllowed/i.test(String(e)) ? 'Permite el acceso a la cámara en tu navegador para escanear.' : 'No se pudo abrir la cámara. Escribe el código manualmente.');
    }
  }
  useEffect(() => () => { void stopCamera(); }, []);

  async function decide(approve: boolean) {
    if (!found) return;
    if (!approve && !reason.trim()) return toast('error', 'Indica el motivo del rechazo.');
    setBusy(true);
    try {
      const r = await api.validateDelivery(found.code, approve, approve ? undefined : reason.trim());
      setDone(approve ? { ok: true, text: `Entrega validada. Se acreditaron ${r.points_awarded} EcoPuntos a ${found.user_name}.` } : { ok: false, text: 'Entrega rechazada. El usuario recibirá el motivo.' });
      setFound(null); setRejecting(false); setReason(''); setManual('');
    } catch (e) { toast('error', errMsg(e)); }
    finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader title="Escanear QR" description="Escanea el código del usuario, revisa el aparato y confirma la entrega." />
      {!online && <div className="mb-4"><ErrorBox message="Sin conexión. Las validaciones requieren internet." /></div>}

      {done && (
        <div className={`mb-4 flex items-start gap-3 rounded-card p-4 text-sm ${done.ok ? 'bg-brand-900 text-white' : 'border border-line bg-white text-ink'}`}>
          {done.ok ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-lime-400" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />}
          <span className="flex-1">{done.text}</span>
        </div>
      )}

      {!found && (
        <Card className="overflow-hidden">
          <div className="relative bg-brand-950">
            <div id="qr-reader" className="aspect-square w-full [&_video]:h-full [&_video]:w-full [&_video]:object-cover" />
            {!scanning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center text-white">
                <div className="relative h-40 w-40 rounded-2xl border-2 border-dashed border-lime-400/60"><ScanLine className="absolute inset-0 m-auto h-10 w-10 text-lime-400" /></div>
                <Button variant="accent" icon={<Camera className="h-4 w-4" />} onClick={startCamera} disabled={!online}>Abrir cámara</Button>
                {camError && <p className="max-w-xs text-sm text-amber-200">{camError}</p>}
              </div>
            )}
          </div>
          {scanning && <div className="p-3"><Button variant="secondary" className="w-full" icon={<CameraOff className="h-4 w-4" />} onClick={stopCamera}>Detener cámara</Button></div>}
          <form className="space-y-3 border-t border-line p-5" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) void lookup(manual); }}>
            <Field label="O escribe el código" htmlFor="code" hint="El código aparece debajo del QR en el teléfono del usuario.">
              <div className="flex gap-2">
                <Input id="code" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Pega el código completo" autoComplete="off" />
                <Button type="submit" variant="secondary" icon={<Keyboard className="h-4 w-4" />} disabled={!manual.trim() || !online}>Buscar</Button>
              </div>
            </Field>
            {lookupErr && <ErrorBox message={lookupErr} />}
          </form>
        </Card>
      )}

      {found && (
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-muted">Entrega de {found.user_name}</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-ink">{found.quantity} × {found.device_name}</h2>
              <p className="mt-1 text-sm text-muted">{found.point_name}</p>
            </div>
            <StatusBadge status={found.status} />
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg bg-canvas p-3"><dt className="text-xs text-muted">EcoPuntos a acreditar</dt><dd className="mt-1 text-xl font-semibold tabular-nums text-brand-900">{found.points_per_unit * found.quantity}</dd></div>
            <div className="rounded-lg bg-canvas p-3"><dt className="text-xs text-muted">Peso estimado</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{fmtNum(found.estimated_weight_kg, 2)} kg</dd></div>
            <div className="rounded-lg bg-canvas p-3"><dt className="text-xs text-muted">Estado declarado</dt><dd className="mt-1 font-medium">{{ funciona: 'Funciona', usado: 'Usado', danado: 'Dañado' }[found.condition]}</dd></div>
            <div className="rounded-lg bg-canvas p-3"><dt className="text-xs text-muted">Datos borrados</dt><dd className="mt-1 font-medium">{found.data_erased ? 'Sí, confirmado' : 'No aplica'}</dd></div>
          </dl>
          {found.notes && <p className="mt-3 rounded-lg border border-line p-3 text-sm"><span className="text-muted">Nota: </span>{found.notes}</p>}
          <p className="mt-3 text-xs text-muted">Registrada el {fmtDateTime(found.created_at)}</p>

          {found.status !== 'pendiente' ? (
            <div className="mt-5"><ErrorBox message={`Esta entrega ya fue procesada (${found.status}). No se puede validar de nuevo.`} /></div>
          ) : !found.can_manage ? (
            <div className="mt-5"><ErrorBox message="Esta entrega pertenece a un punto que no tienes asignado." /></div>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-2">
              <Button variant="danger" onClick={() => setRejecting(true)} disabled={busy || !online}>Rechazar</Button>
              <Button onClick={() => decide(true)} loading={busy} disabled={!online}>Validar entrega</Button>
            </div>
          )}
          <Button variant="ghost" className="mt-2 w-full" onClick={() => { setFound(null); setLookupErr(null); }}>Escanear otro código</Button>
        </Card>
      )}

      <Modal open={rejecting} onClose={() => setRejecting(false)} title="Rechazar entrega"
        footer={<><Button variant="secondary" onClick={() => setRejecting(false)}>Volver</Button><Button variant="danger" loading={busy} onClick={() => decide(false)}>Rechazar entrega</Button></>}>
        <Field label="Motivo del rechazo" htmlFor="reason" hint="El usuario verá este mensaje.">
          <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej.: el aparato no corresponde al tipo registrado" maxLength={300} />
        </Field>
      </Modal>
    </div>
  );
}

export function StaffHistory() {
  const points = useManagedPoints();
  const ids = (points.data ?? []).map((p) => p.id);
  const dels = useAsync(() => api.staffDeliveries(ids), [ids.join(',')]);
  const list: Delivery[] = (dels.data ?? []).filter((d) => d.status !== 'pendiente');
  if (points.loading || dels.loading) return <Spinner />;
  return (
    <div>
      <PageHeader title="Historial" description="Entregas validadas, rechazadas o canceladas en tus puntos." />
      {dels.error && <ErrorBox message={dels.error} onRetry={dels.reload} />}
      <Table head={['Fecha', 'Aparato', 'Punto', 'Estado', 'EcoPuntos']} empty={!list.length}>
        {list.map((d) => (
          <tr key={d.id}>
            <Td className="whitespace-nowrap text-muted">{fmtDateTime(d.validated_at ?? d.created_at)}</Td>
            <Td>{d.quantity} × {d.electronic_devices?.name}</Td>
            <Td className="text-muted">{d.collection_points?.name}</Td>
            <Td><StatusBadge status={d.status} /></Td>
            <Td className="tabular-nums">{d.points_awarded || '—'}</Td>
          </tr>
        ))}
      </Table>
      <p className="mt-3 text-xs text-muted">Los nombres de los usuarios se muestran solo al escanear su código.</p>
    </div>
  );
}
