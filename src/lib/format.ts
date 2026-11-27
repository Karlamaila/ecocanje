import type { DeliveryStatus } from './types';

export const DAY_LABELS: Record<string, string> = { lun: 'Lun', mar: 'Mar', mie: 'Mié', jue: 'Jue', vie: 'Vie', sab: 'Sáb', dom: 'Dom' };
export const ALL_DAYS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];

export const nf = new Intl.NumberFormat('es-DO');
export const fmtNum = (n: number | null | undefined, digits = 0) =>
  new Intl.NumberFormat('es-DO', { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(Number(n ?? 0));

export const fmtDate = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat('es-DO', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso)) : '—';

export const fmtDateTime = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat('es-DO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso)) : '—';

export const fmtTime = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  const d = new Date(); d.setHours(h, m);
  return new Intl.DateTimeFormat('es-DO', { hour: 'numeric', minute: '2-digit' }).format(d);
};

export const daysText = (days: string[]) => days.map((d) => DAY_LABELS[d] ?? d).join(', ');

export const STATUS_LABEL: Record<DeliveryStatus, string> = {
  pendiente: 'Pendiente', validada: 'Validada', rechazada: 'Rechazada', cancelada: 'Cancelada'
};

export const fullName = (p?: { first_name: string; last_name: string } | null) =>
  p ? `${p.first_name} ${p.last_name}`.trim() || 'Sin nombre' : '—';

/** Extrae el mensaje de error de Supabase en español. */
export function errMsg(e: unknown): string {
  if (!navigator.onLine) return 'Sin conexión a internet. La operación no se realizó.';
  const m = (e as { message?: string })?.message ?? String(e);
  if (/Invalid login credentials/i.test(m)) return 'Correo o contraseña incorrectos.';
  if (/Email not confirmed/i.test(m)) return 'Confirma tu correo antes de iniciar sesión. Revisa tu bandeja de entrada.';
  if (/User already registered/i.test(m)) return 'Ya existe una cuenta con ese correo.';
  if (/Password should be at least/i.test(m)) return 'La contraseña debe tener al menos 8 caracteres.';
  if (/rate limit/i.test(m)) return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'No se pudo conectar con el servidor. Revisa tu conexión.';
  return m;
}

export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = '﻿' + [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
