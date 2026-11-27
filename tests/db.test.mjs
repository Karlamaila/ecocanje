// Pruebas de la base de datos con PGlite (PostgreSQL en WebAssembly).
// Simula el entorno de Supabase (roles anon/authenticated, auth.users, auth.uid())
// y verifica los flujos críticos: entregas, validación QR, EcoPuntos, canjes y RLS.
// Ejecutar: npm run test:db
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const db = new PGlite();
let passed = 0, failed = 0;
const ok = (name) => { passed++; console.log('  ✔ ' + name); };
const bad = (name, e) => { failed++; console.log('  ✘ ' + name + ' → ' + (e?.message ?? e)); };

async function test(name, fn) { try { await fn(); ok(name); } catch (e) { bad(name, e); } }
async function expectError(name, fn, pattern) {
  try { await fn(); bad(name, 'se esperaba un error'); }
  catch (e) { if (!pattern || pattern.test(e.message)) ok(name); else bad(name, e); }
}
async function as(uid, sql, params = []) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid ?? ''}', false); set role ${uid ? 'authenticated' : 'anon'};`);
  try { return await db.query(sql, params); } finally { await db.exec('reset role;'); }
}

// ---- entorno tipo Supabase
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
  grant usage on schema public to anon, authenticated;
`);
await db.exec(readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'));
console.log('Esquema cargado');

const mk = async (email, first) => (await db.query(
  `insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`, [email, { first_name: first, last_name: 'Prueba', role: 'admin' }])).rows[0].id;
const U = await mk('usuario@ecocanje.demo', 'María');
const S = await mk('encargado@ecocanje.demo', 'Carlos');
const A = await mk('admin@ecocanje.demo', 'Admin');
const O = await mk('otro@ecocanje.demo', 'Otro');
for (const e of ['ana', 'pedro', 'laura']) await mk(e + '@ecocanje.demo', e);

console.log('\nRegistro y roles');
await test('el perfil se crea con rol usuario aunque el metadato diga admin', async () => {
  const r = await db.query(`select role from profiles where id = $1`, [U]);
  if (r.rows[0].role !== 'usuario') throw new Error('rol ' + r.rows[0].role);
});
await expectError('un usuario no puede asignarse rol admin', () => as(U, `update profiles set role = 'admin' where id = $1`, [U]), /permiso/);
await expectError('un usuario no puede modificar su saldo', () => as(U, `update profiles set eco_points = 9999 where id = $1`, [U]), /saldo|permission/);
await test('un usuario puede editar su nombre', async () => { await as(U, `update profiles set first_name = 'María José' where id = $1`, [U]); });

// script de demo (asigna roles y crea movimientos)
await db.exec(readFileSync(new URL('../supabase/demo_users.sql', import.meta.url), 'utf8'));
await test('script de demostración: roles y entregas creadas', async () => {
  const r = await db.query(`select (select role from profiles where id = $1) r1, (select role from profiles where id = $2) r2, (select count(*)::int from deliveries where is_demo) n`, [S, A]);
  if (r.rows[0].r1 !== 'encargado' || r.rows[0].r2 !== 'admin' || r.rows[0].n < 30) throw new Error(JSON.stringify(r.rows[0]));
});
await test('script de demostración: saldos coinciden con transacciones', async () => {
  const r = await db.query(`select count(*)::int n from profiles p where eco_points <> coalesce((select sum(amount) from eco_points_transactions t where t.user_id = p.id), 0)`);
  if (r.rows[0].n !== 0) throw new Error(r.rows[0].n + ' perfiles descuadrados');
});

console.log('\nCatálogos públicos (anónimo)');
await test('anónimo ve los 5 puntos de recolección', async () => {
  const r = await as(null, `select count(*)::int n from collection_points`);
  if (r.rows[0].n !== 5) throw new Error(r.rows[0].n);
});
await test('anónimo ve estadísticas públicas', async () => { await as(null, `select public_stats()`); });
await test('anónimo no ve entregas', async () => {
  try { const r = await as(null, `select count(*)::int n from deliveries`); if (r.rows[0].n !== 0) throw new Error('ve ' + r.rows[0].n); }
  catch (e) { if (!/permission/.test(e.message)) throw e; }
});

console.log('\nEntregas y QR');
const P1 = '11111111-1111-4111-8111-000000000001';   // asignado al encargado
const P4 = '11111111-1111-4111-8111-000000000004';   // NO asignado
const dev = async (slug) => (await db.query(`select id from electronic_devices where slug = $1`, [slug])).rows[0].id;
const cel = await dev('celular'), cab = await dev('cargador'), mon = await dev('monitor');

await expectError('celular sin confirmar borrado de datos es rechazado', () => as(U, `select * from create_delivery($1, $2, 1, 'usado', false, '')`, [P1, cel]), /borraste/);
await expectError('aparato no aceptado en el punto es rechazado', () => as(U, `select * from create_delivery($1, $2, 1, 'usado', true, '')`, [P4, mon]), /no recibe/);
await expectError('punto en mantenimiento es rechazado', () => as(U, `select * from create_delivery('11111111-1111-4111-8111-000000000005', $1, 1, 'usado', true, '')`, [mon]), /no está disponible/);
let d1;
await test('usuario registra entrega y recibe código QR único', async () => {
  // limpiar pendientes demo de este usuario para no chocar con el límite de 5
  await db.query(`delete from deliveries where user_id = $1 and status = 'pendiente'`, [U]);
  const r = await as(U, `select * from create_delivery($1, $2, 2, 'usado', true, 'Prueba')`, [P1, cel]);
  d1 = r.rows[0];
  if (!/^[0-9a-f]{64}$/.test(d1.code) || d1.status !== 'pendiente') throw new Error(JSON.stringify(d1));
});
await expectError('usuario no puede insertar entregas directamente', () => as(U, `insert into deliveries (code, user_id, point_id, device_id) values ('x', $1, $2, $3)`, [U, P1, cel]), /permission/);
await expectError('usuario no puede validar QR', () => as(U, `select * from validate_delivery($1, true)`, [d1.code]), /no tienes asignado/);
await test('el encargado encuentra la entrega por QR (con prefijo)', async () => {
  const r = await as(S, `select * from lookup_delivery($1)`, ['ecocanje:entrega:' + d1.code]);
  if (r.rows.length !== 1 || !r.rows[0].can_manage) throw new Error('no encontrada');
});
let before;
await test('el encargado valida y se acreditan los puntos correctos', async () => {
  before = (await db.query(`select eco_points from profiles where id = $1`, [U])).rows[0].eco_points;
  const r = await as(S, `select * from validate_delivery($1, true)`, [d1.code]);
  const after = (await db.query(`select eco_points from profiles where id = $1`, [U])).rows[0].eco_points;
  if (r.rows[0].status !== 'validada' || after - before !== 100) throw new Error(`saldo ${before} → ${after}`);
});
await expectError('un QR no puede validarse dos veces', () => as(S, `select * from validate_delivery($1, true)`, [d1.code]), /ya fue procesada/);
await test('solo existe una acreditación para la entrega', async () => {
  const r = await db.query(`select count(*)::int n from eco_points_transactions where delivery_id = $1`, [d1.id]);
  if (r.rows[0].n !== 1) throw new Error(r.rows[0].n);
});
let d4;
await test('usuario registra entrega en un punto no asignado al encargado', async () => {
  d4 = (await as(U, `select * from create_delivery($1, $2, 1, 'usado', false, '')`, [P4, cab])).rows[0];
});
await expectError('encargado no puede validar entregas de puntos no asignados', () => as(S, `select * from validate_delivery($1, true)`, [d4.code]), /no tienes asignado/);
await test('encargado no ve entregas de puntos no asignados', async () => {
  const r = await as(S, `select count(*)::int n from deliveries where point_id = $1`, [P4]);
  if (r.rows[0].n !== 0) throw new Error(r.rows[0].n);
});
await expectError('rechazo sin motivo no se permite', () => as(A, `select * from validate_delivery($1, false, '')`, [d4.code]), /motivo/);
await test('admin puede rechazar con motivo cualquier entrega', async () => {
  const r = await as(A, `select * from validate_delivery($1, false, 'Aparato distinto')`, [d4.code]);
  if (r.rows[0].status !== 'rechazada') throw new Error(r.rows[0].status);
});
await test('usuario cancela su entrega pendiente', async () => {
  const d = (await as(U, `select * from create_delivery($1, $2, 1, 'usado', false, '')`, [P1, cab])).rows[0];
  const r = await as(U, `select * from cancel_delivery($1)`, [d.id]);
  if (r.rows[0].status !== 'cancelada') throw new Error(r.rows[0].status);
});
await test('otro usuario no ve las entregas ajenas', async () => {
  const r = await as(O, `select count(*)::int n from deliveries where user_id = $1`, [U]);
  if (r.rows[0].n !== 0) throw new Error(r.rows[0].n);
});

console.log('\nCanjes');
const cheap = (await db.query(`select id, cost_points from coupons order by cost_points asc limit 1`)).rows[0];
await test('usuario canjea un cupón con puntos suficientes', async () => {
  const b = (await db.query(`select eco_points from profiles where id = $1`, [U])).rows[0].eco_points;
  const r = await as(U, `select * from redeem_coupon($1)`, [cheap.id]);
  const a = (await db.query(`select eco_points from profiles where id = $1`, [U])).rows[0].eco_points;
  if (!/^EC-[0-9A-F]{8}$/.test(r.rows[0].code) || b - a !== cheap.cost_points) throw new Error(`${b} → ${a}`);
});
await expectError('canje duplicado inmediato es bloqueado', () => as(U, `select * from redeem_coupon($1)`, [cheap.id]), /hace unos segundos/);
await expectError('sin puntos suficientes no se canjea (saldo nunca negativo)', () => as(O, `select * from redeem_coupon($1)`, [cheap.id]), /faltan/);
await test('ningún saldo es negativo', async () => {
  const r = await db.query(`select count(*)::int n from profiles where eco_points < 0`);
  if (r.rows[0].n) throw new Error(r.rows[0].n);
});

console.log('\nAdministración');
await expectError('usuario no puede crear puntos de recolección', () => as(U, `insert into collection_points (name, location, latitude, longitude) values ('X','Y',18,-69)`), /row-level|permission/);
await test('admin crea un punto de recolección', async () => {
  await as(A, `insert into collection_points (name, location, latitude, longitude) values ('Nuevo punto','Campus',18.47,-69.91)`);
});
await expectError('usuario no puede llamar admin_set_role', () => as(U, `select admin_set_role($1, 'admin')`, [O]), /administrador/);
await test('admin cambia el rol de un usuario', async () => {
  await as(A, `select admin_set_role($1, 'encargado')`, [O]);
  const r = await db.query(`select role from profiles where id = $1`, [O]);
  if (r.rows[0].role !== 'encargado') throw new Error(r.rows[0].role);
});
await expectError('admin no puede quitarse su propio rol', () => as(A, `select admin_set_role($1, 'usuario')`, [A]), /propio/);
await test('admin ve todas las entregas', async () => {
  const r = await as(A, `select count(*)::int n from deliveries`);
  if (r.rows[0].n < 30) throw new Error(r.rows[0].n);
});
await test('admin desactiva una cuenta y esa cuenta no puede registrar entregas', async () => {
  await as(A, `select admin_set_active($1, false)`, [O]);
  try { await as(O, `select * from create_delivery($1, $2, 1, 'usado', false, '')`, [P1, cab]); throw new Error('permitió'); }
  catch (e) { if (!/desactivada/.test(e.message)) throw e; }
});

console.log(`\nResultado: ${passed} pruebas correctas, ${failed} fallidas`);
process.exit(failed ? 1 : 0);
