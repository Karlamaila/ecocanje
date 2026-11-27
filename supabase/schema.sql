-- =====================================================================
-- EcoCanje · Esquema completo de base de datos (Supabase / PostgreSQL)
-- UNIBE · Formulación y Evaluación de Proyectos · Grupo 5
--
-- Ejecutar UNA vez en Supabase → SQL Editor → New query → Run.
-- Incluye: tablas, restricciones, índices, funciones, triggers,
-- políticas RLS, bucket de logos y datos de demostración (sin usuarios).
-- Las cuentas de prueba se crean después: ver supabase/demo_users.sql
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Limpieza opcional (descomentar para reinstalar desde cero)
-- ---------------------------------------------------------------------
-- drop schema if exists public cascade; create schema public;
-- grant usage on schema public to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- 1. Tablas
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  first_name  text not null default '',
  last_name   text not null default '',
  email       text not null,
  role        text not null default 'usuario' check (role in ('usuario','encargado','admin')),
  is_active   boolean not null default true,
  eco_points  integer not null default 0 check (eco_points >= 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.electronic_devices (
  id               serial primary key,
  slug             text not null unique,
  name             text not null,
  category         text not null,
  waste_type       text not null,
  recyclable       boolean not null default true,
  points_per_unit  integer not null check (points_per_unit > 0),
  avg_weight_kg    numeric(6,2) not null check (avg_weight_kg > 0),
  has_battery      boolean not null default false,
  stores_data      boolean not null default false,
  preparation      text not null default '',
  safety           text not null default '',
  data_protection  text not null default '',
  damaged_advice   text not null default '',
  is_active        boolean not null default true,
  created_at       timestamptz not null default now()
);

create table if not exists public.collection_points (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  location      text not null,
  latitude      double precision not null check (latitude between -90 and 90),
  longitude     double precision not null check (longitude between -180 and 180),
  opening_time  time not null default '08:00',
  closing_time  time not null default '17:00',
  days          text[] not null default array['lun','mar','mie','jue','vie'],
  description   text not null default '',
  status        text not null default 'activo' check (status in ('activo','inactivo','mantenimiento')),
  is_demo       boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (closing_time > opening_time)
);

create table if not exists public.accepted_devices (
  point_id   uuid not null references public.collection_points(id) on delete cascade,
  device_id  integer not null references public.electronic_devices(id) on delete cascade,
  primary key (point_id, device_id)
);

create table if not exists public.collection_point_staff (
  point_id     uuid not null references public.collection_points(id) on delete cascade,
  user_id      uuid not null references public.profiles(id) on delete cascade,
  assigned_at  timestamptz not null default now(),
  primary key (point_id, user_id)
);

create table if not exists public.deliveries (
  id                   uuid primary key default gen_random_uuid(),
  code                 text not null unique,            -- token aleatorio del QR (sin datos personales)
  user_id              uuid not null references public.profiles(id) on delete cascade,
  point_id             uuid not null references public.collection_points(id),
  device_id            integer not null references public.electronic_devices(id),
  quantity             integer not null default 1 check (quantity between 1 and 20),
  estimated_weight_kg  numeric(8,2) not null default 0 check (estimated_weight_kg >= 0),
  condition            text not null default 'usado' check (condition in ('funciona','usado','danado')),
  data_erased          boolean not null default false,
  notes                text not null default '',
  status               text not null default 'pendiente' check (status in ('pendiente','validada','rechazada','cancelada')),
  points_awarded       integer not null default 0 check (points_awarded >= 0),
  validated_by         uuid references public.profiles(id),
  validated_at         timestamptz,
  rejection_reason     text,
  is_demo              boolean not null default false,
  created_at           timestamptz not null default now()
);

-- Bitácora de cambios de estado de cada entrega
create table if not exists public.delivery_transactions (
  id           bigserial primary key,
  delivery_id  uuid not null references public.deliveries(id) on delete cascade,
  from_status  text,
  to_status    text not null,
  actor_id     uuid references public.profiles(id),
  note         text not null default '',
  created_at   timestamptz not null default now()
);

create table if not exists public.partners (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  description  text not null default '',
  address      text not null default '',
  logo_url     text,
  is_active    boolean not null default true,
  is_demo      boolean not null default false,
  created_at   timestamptz not null default now()
);

create table if not exists public.coupons (
  id           uuid primary key default gen_random_uuid(),
  partner_id   uuid not null references public.partners(id) on delete cascade,
  title        text not null,
  description  text not null default '',
  benefit      text not null,
  cost_points  integer not null check (cost_points > 0),
  expires_at   date not null,
  conditions   text not null default '',
  stock        integer check (stock is null or stock >= 0),
  is_active    boolean not null default true,
  created_at   timestamptz not null default now()
);

create table if not exists public.coupon_redemptions (
  id            uuid primary key default gen_random_uuid(),
  coupon_id     uuid not null references public.coupons(id),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  code          text not null unique,
  points_spent  integer not null check (points_spent > 0),
  status        text not null default 'activo' check (status in ('activo','usado','vencido')),
  created_at    timestamptz not null default now()
);

create table if not exists public.eco_points_transactions (
  id             bigserial primary key,
  user_id        uuid not null references public.profiles(id) on delete cascade,
  amount         integer not null check (amount <> 0),
  type           text not null check (type in ('acreditacion','canje','ajuste')),
  delivery_id    uuid references public.deliveries(id),
  redemption_id  uuid references public.coupon_redemptions(id),
  balance_after  integer not null check (balance_after >= 0),
  description    text not null default '',
  created_at     timestamptz not null default now()
);
-- Una entrega solo puede acreditar puntos una vez
create unique index if not exists ux_points_one_credit_per_delivery
  on public.eco_points_transactions(delivery_id) where type = 'acreditacion';

create table if not exists public.notifications (
  id          bigserial primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  title       text not null,
  body        text not null default '',
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. Índices
-- ---------------------------------------------------------------------
create index if not exists ix_deliveries_user     on public.deliveries(user_id, created_at desc);
create index if not exists ix_deliveries_point    on public.deliveries(point_id, status);
create index if not exists ix_deliveries_status   on public.deliveries(status, created_at desc);
create index if not exists ix_points_tx_user      on public.eco_points_transactions(user_id, created_at desc);
create index if not exists ix_redemptions_user    on public.coupon_redemptions(user_id, created_at desc);
create index if not exists ix_coupons_partner     on public.coupons(partner_id);
create index if not exists ix_staff_user          on public.collection_point_staff(user_id);
create index if not exists ix_notifications_user  on public.notifications(user_id, is_read, created_at desc);
create index if not exists ix_delivery_tx_delivery on public.delivery_transactions(delivery_id);

-- ---------------------------------------------------------------------
-- 3. Funciones auxiliares de autorización
-- ---------------------------------------------------------------------
create or replace function public.current_app_role()
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select role from public.profiles where id = auth.uid() and is_active), 'anon');
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and is_active);
$$;

create or replace function public.is_staff_of(p_point uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.collection_point_staff s
    join public.profiles p on p.id = s.user_id
    where s.point_id = p_point and s.user_id = auth.uid() and p.role = 'encargado' and p.is_active
  );
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end; $$;

drop trigger if exists trg_profiles_touch on public.profiles;
create trigger trg_profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();
drop trigger if exists trg_points_touch on public.collection_points;
create trigger trg_points_touch before update on public.collection_points
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- 4. Perfil automático al registrarse (siempre con rol "usuario")
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, first_name, last_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data->>'first_name', ''), 60),
    left(coalesce(new.raw_user_meta_data->>'last_name', ''), 60),
    'usuario'                       -- nunca se toma el rol de los metadatos del cliente
  )
  on conflict (id) do nothing;
  insert into public.notifications (user_id, title, body)
  values (new.id, 'Bienvenido a EcoCanje', 'Consulta el mapa y registra tu primera entrega para ganar EcoPuntos.');
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 5. Protección de campos sensibles del perfil
--    Un usuario puede editar su nombre, pero no su rol, saldo ni estado.
--    Solo las funciones internas (bandera de sesión) o un admin pueden.
-- ---------------------------------------------------------------------
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('ecocanje.internal', true), '') = 'on' then
    return new;
  end if;
  if new.eco_points is distinct from old.eco_points then
    raise exception 'El saldo de EcoPuntos solo cambia mediante entregas validadas o canjes';
  end if;
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active) and not public.is_admin() then
    raise exception 'No tienes permiso para cambiar el rol o el estado de la cuenta';
  end if;
  if new.id = auth.uid() and new.role is distinct from old.role then
    raise exception 'Un administrador no puede cambiar su propio rol';
  end if;
  new.email := old.email;  -- el correo se gestiona en Supabase Auth
  return new;
end; $$;

drop trigger if exists trg_guard_profile on public.profiles;
create trigger trg_guard_profile before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ---------------------------------------------------------------------
-- 6. Operaciones de negocio (transaccionales, validadas en el servidor)
-- ---------------------------------------------------------------------

-- 6.1 Registrar una entrega (usuario)
create or replace function public.create_delivery(
  p_point uuid, p_device integer, p_quantity integer default 1,
  p_condition text default 'usado', p_data_erased boolean default false, p_notes text default ''
) returns public.deliveries
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_dev public.electronic_devices;
  v_row public.deliveries;
  v_pending int;
begin
  if v_uid is null then raise exception 'Debes iniciar sesión'; end if;
  if not exists (select 1 from profiles where id = v_uid and is_active) then
    raise exception 'Tu cuenta está desactivada';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 20 then
    raise exception 'La cantidad debe estar entre 1 y 20';
  end if;
  if not exists (select 1 from collection_points where id = p_point and status = 'activo') then
    raise exception 'El punto de recolección no está disponible';
  end if;
  select * into v_dev from electronic_devices where id = p_device and is_active;
  if not found then raise exception 'Tipo de aparato no válido'; end if;
  if not exists (select 1 from accepted_devices where point_id = p_point and device_id = p_device) then
    raise exception 'Este punto no recibe %', lower(v_dev.name);
  end if;
  if v_dev.stores_data and not coalesce(p_data_erased, false) then
    raise exception 'Confirma que borraste tus datos personales antes de entregar este aparato';
  end if;
  select count(*) into v_pending from deliveries where user_id = v_uid and status = 'pendiente';
  if v_pending >= 5 then
    raise exception 'Tienes 5 entregas pendientes. Entrégalas o cancélalas antes de registrar otra';
  end if;

  insert into deliveries (code, user_id, point_id, device_id, quantity, estimated_weight_kg, condition, data_erased, notes)
  values (
    replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
    v_uid, p_point, p_device, p_quantity, round(v_dev.avg_weight_kg * p_quantity, 2),
    coalesce(p_condition, 'usado'), coalesce(p_data_erased, false), left(coalesce(p_notes, ''), 300)
  ) returning * into v_row;

  insert into delivery_transactions (delivery_id, from_status, to_status, actor_id, note)
  values (v_row.id, null, 'pendiente', v_uid, 'Entrega registrada por el usuario');
  return v_row;
end; $$;

-- 6.2 Cancelar una entrega pendiente (dueño)
create or replace function public.cancel_delivery(p_delivery uuid)
returns public.deliveries language plpgsql security definer set search_path = public as $$
declare v_row public.deliveries;
begin
  select * into v_row from deliveries where id = p_delivery for update;
  if not found or v_row.user_id <> auth.uid() then raise exception 'Entrega no encontrada'; end if;
  if v_row.status <> 'pendiente' then raise exception 'Solo puedes cancelar entregas pendientes'; end if;
  update deliveries set status = 'cancelada' where id = p_delivery returning * into v_row;
  insert into delivery_transactions (delivery_id, from_status, to_status, actor_id, note)
  values (p_delivery, 'pendiente', 'cancelada', auth.uid(), 'Cancelada por el usuario');
  return v_row;
end; $$;

-- 6.3 Buscar entrega por código QR (encargado del punto o admin)
create or replace function public.lookup_delivery(p_code text)
returns table (
  id uuid, code text, status text, quantity integer, estimated_weight_kg numeric,
  condition text, data_erased boolean, notes text, created_at timestamptz,
  point_id uuid, point_name text, device_name text, points_per_unit integer,
  user_name text, can_manage boolean
) language plpgsql stable security definer set search_path = public as $$
declare v_code text := lower(regexp_replace(coalesce(p_code, ''), '^ecocanje:entrega:', '', 'i'));
begin
  if public.current_app_role() not in ('encargado','admin') then
    raise exception 'Solo los encargados pueden validar entregas';
  end if;
  return query
    select d.id, d.code, d.status, d.quantity, d.estimated_weight_kg, d.condition, d.data_erased, d.notes, d.created_at,
           d.point_id, cp.name, ed.name, ed.points_per_unit,
           trim(p.first_name || ' ' || left(p.last_name, 1) || '.'),
           (public.is_admin() or public.is_staff_of(d.point_id))
    from deliveries d
    join collection_points cp on cp.id = d.point_id
    join electronic_devices ed on ed.id = d.device_id
    join profiles p on p.id = d.user_id
    where d.code = v_code
      and (public.is_admin() or public.is_staff_of(d.point_id));
end; $$;

-- 6.4 Validar o rechazar una entrega y acreditar EcoPuntos (encargado/admin)
create or replace function public.validate_delivery(p_code text, p_approve boolean, p_reason text default null)
returns public.deliveries language plpgsql security definer set search_path = public as $$
declare
  v_code text := lower(regexp_replace(coalesce(p_code, ''), '^ecocanje:entrega:', '', 'i'));
  v_row public.deliveries;
  v_ppu int;
  v_points int;
  v_balance int;
  v_device text;
begin
  if auth.uid() is null then raise exception 'Debes iniciar sesión'; end if;
  select * into v_row from deliveries where code = v_code for update;   -- bloqueo: evita doble validación
  if not found then raise exception 'Código QR no válido'; end if;
  if not (public.is_admin() or public.is_staff_of(v_row.point_id)) then
    raise exception 'Esta entrega pertenece a un punto que no tienes asignado';
  end if;
  if v_row.status <> 'pendiente' then
    raise exception 'Esta entrega ya fue procesada (estado: %)', v_row.status;
  end if;
  if v_row.user_id = auth.uid() then
    raise exception 'No puedes validar tus propias entregas';
  end if;

  perform set_config('ecocanje.internal', 'on', true);

  if p_approve then
    select points_per_unit, name into v_ppu, v_device from electronic_devices where id = v_row.device_id;
    v_points := v_ppu * v_row.quantity;
    update deliveries set status = 'validada', points_awarded = v_points, validated_by = auth.uid(), validated_at = now()
      where id = v_row.id returning * into v_row;
    update profiles set eco_points = eco_points + v_points where id = v_row.user_id returning eco_points into v_balance;
    insert into eco_points_transactions (user_id, amount, type, delivery_id, balance_after, description)
      values (v_row.user_id, v_points, 'acreditacion', v_row.id, v_balance, 'Entrega validada: ' || v_row.quantity || ' × ' || v_device);
    insert into delivery_transactions (delivery_id, from_status, to_status, actor_id, note)
      values (v_row.id, 'pendiente', 'validada', auth.uid(), v_points || ' EcoPuntos acreditados');
    insert into notifications (user_id, title, body)
      values (v_row.user_id, 'Entrega validada', 'Recibiste ' || v_points || ' EcoPuntos. ¡Gracias por reciclar!');
  else
    if coalesce(trim(p_reason), '') = '' then raise exception 'Indica el motivo del rechazo'; end if;
    update deliveries set status = 'rechazada', rejection_reason = left(p_reason, 300), validated_by = auth.uid(), validated_at = now()
      where id = v_row.id returning * into v_row;
    insert into delivery_transactions (delivery_id, from_status, to_status, actor_id, note)
      values (v_row.id, 'pendiente', 'rechazada', auth.uid(), left(p_reason, 300));
    insert into notifications (user_id, title, body)
      values (v_row.user_id, 'Entrega rechazada', 'Motivo: ' || left(p_reason, 200));
  end if;

  perform set_config('ecocanje.internal', 'off', true);
  return v_row;
end; $$;

-- 6.5 Canjear un cupón (usuario)
create or replace function public.redeem_coupon(p_coupon uuid)
returns public.coupon_redemptions language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_c public.coupons;
  v_partner text;
  v_balance int;
  v_red public.coupon_redemptions;
begin
  if v_uid is null then raise exception 'Debes iniciar sesión'; end if;
  -- Bloquea el perfil: los canjes simultáneos del mismo usuario se procesan uno a la vez
  select eco_points into v_balance from profiles where id = v_uid and is_active for update;
  if not found then raise exception 'Tu cuenta está desactivada'; end if;

  select * into v_c from coupons where id = p_coupon for update;
  if not found or not v_c.is_active then raise exception 'Este cupón no está disponible'; end if;
  if v_c.expires_at < current_date then raise exception 'Este cupón está vencido'; end if;
  if v_c.stock is not null and v_c.stock <= 0 then raise exception 'Este cupón está agotado'; end if;
  select name into v_partner from partners where id = v_c.partner_id and is_active;
  if not found then raise exception 'El comercio de este cupón no está activo'; end if;
  if v_balance < v_c.cost_points then
    raise exception 'Te faltan % EcoPuntos para este cupón', v_c.cost_points - v_balance;
  end if;
  -- Evita canjes duplicados por doble clic o reintentos
  if exists (select 1 from coupon_redemptions where user_id = v_uid and coupon_id = p_coupon and created_at > now() - interval '15 seconds') then
    raise exception 'Ya canjeaste este cupón hace unos segundos';
  end if;

  perform set_config('ecocanje.internal', 'on', true);
  insert into coupon_redemptions (coupon_id, user_id, code, points_spent)
    values (p_coupon, v_uid, 'EC-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)), v_c.cost_points)
    returning * into v_red;
  update profiles set eco_points = eco_points - v_c.cost_points where id = v_uid returning eco_points into v_balance;
  insert into eco_points_transactions (user_id, amount, type, redemption_id, balance_after, description)
    values (v_uid, -v_c.cost_points, 'canje', v_red.id, v_balance, 'Canje: ' || v_c.title || ' (' || v_partner || ')');
  if v_c.stock is not null then update coupons set stock = stock - 1 where id = p_coupon; end if;
  insert into notifications (user_id, title, body)
    values (v_uid, 'Cupón canjeado', v_c.title || ' en ' || v_partner || '. Código: ' || v_red.code);
  perform set_config('ecocanje.internal', 'off', true);
  return v_red;
end; $$;

-- 6.6 Administración de cuentas (solo admin)
create or replace function public.admin_set_role(p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo un administrador puede cambiar roles'; end if;
  if p_role not in ('usuario','encargado','admin') then raise exception 'Rol no válido'; end if;
  if p_user = auth.uid() then raise exception 'No puedes cambiar tu propio rol'; end if;
  update profiles set role = p_role where id = p_user;
  if p_role <> 'encargado' then delete from collection_point_staff where user_id = p_user; end if;
end; $$;

create or replace function public.admin_set_active(p_user uuid, p_active boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo un administrador puede activar o desactivar cuentas'; end if;
  if p_user = auth.uid() then raise exception 'No puedes desactivar tu propia cuenta'; end if;
  update profiles set is_active = p_active where id = p_user;
end; $$;

create or replace function public.admin_mark_redemption_used(p_redemption uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Solo un administrador puede marcar cupones como usados'; end if;
  update coupon_redemptions set status = 'usado' where id = p_redemption and status = 'activo';
end; $$;

-- 6.7 Estadísticas públicas (página de inicio) — solo totales agregados
create or replace function public.public_stats()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'kg_collected',     coalesce((select sum(estimated_weight_kg) from deliveries where status = 'validada'), 0),
    'deliveries',       (select count(*) from deliveries where status = 'validada'),
    'users',            (select count(*) from profiles where role = 'usuario'),
    'points_awarded',   coalesce((select sum(points_awarded) from deliveries where status = 'validada'), 0),
    'active_points',    (select count(*) from collection_points where status = 'activo'),
    'partners',         (select count(*) from partners where is_active),
    'includes_demo',    exists (select 1 from deliveries where is_demo and status = 'validada')
  );
$$;

-- ---------------------------------------------------------------------
-- 7. Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles                enable row level security;
alter table public.electronic_devices      enable row level security;
alter table public.collection_points       enable row level security;
alter table public.accepted_devices        enable row level security;
alter table public.collection_point_staff  enable row level security;
alter table public.deliveries              enable row level security;
alter table public.delivery_transactions   enable row level security;
alter table public.partners                enable row level security;
alter table public.coupons                 enable row level security;
alter table public.coupon_redemptions      enable row level security;
alter table public.eco_points_transactions enable row level security;
alter table public.notifications           enable row level security;

-- profiles
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- catálogos públicos
drop policy if exists devices_read on public.electronic_devices;
create policy devices_read on public.electronic_devices for select to anon, authenticated
  using (is_active or public.is_admin());
drop policy if exists devices_admin on public.electronic_devices;
create policy devices_admin on public.electronic_devices for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists points_read on public.collection_points;
create policy points_read on public.collection_points for select to anon, authenticated using (true);
drop policy if exists points_admin on public.collection_points;
create policy points_admin on public.collection_points for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists accepted_read on public.accepted_devices;
create policy accepted_read on public.accepted_devices for select to anon, authenticated using (true);
drop policy if exists accepted_admin on public.accepted_devices;
create policy accepted_admin on public.accepted_devices for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists staff_read on public.collection_point_staff;
create policy staff_read on public.collection_point_staff for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists staff_admin on public.collection_point_staff;
create policy staff_admin on public.collection_point_staff for all to authenticated
  using (public.is_admin())
  with check (public.is_admin() and exists (select 1 from public.profiles p where p.id = user_id and p.role = 'encargado'));

drop policy if exists partners_read on public.partners;
create policy partners_read on public.partners for select to anon, authenticated
  using (is_active or public.is_admin());
drop policy if exists partners_admin on public.partners;
create policy partners_admin on public.partners for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists coupons_read on public.coupons;
create policy coupons_read on public.coupons for select to anon, authenticated
  using (is_active or public.is_admin());
drop policy if exists coupons_admin on public.coupons;
create policy coupons_admin on public.coupons for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- entregas: lectura según rol; escritura SOLO mediante funciones
drop policy if exists deliveries_read on public.deliveries;
create policy deliveries_read on public.deliveries for select to authenticated
  using (user_id = auth.uid() or public.is_admin() or public.is_staff_of(point_id));

drop policy if exists delivery_tx_read on public.delivery_transactions;
create policy delivery_tx_read on public.delivery_transactions for select to authenticated
  using (exists (select 1 from public.deliveries d where d.id = delivery_id
                 and (d.user_id = auth.uid() or public.is_admin() or public.is_staff_of(d.point_id))));

drop policy if exists points_tx_read on public.eco_points_transactions;
create policy points_tx_read on public.eco_points_transactions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists redemptions_read on public.coupon_redemptions;
create policy redemptions_read on public.coupon_redemptions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists notifications_read on public.notifications;
create policy notifications_read on public.notifications for select to authenticated
  using (user_id = auth.uid());
drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 8. Permisos
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
grant select on public.electronic_devices, public.collection_points, public.accepted_devices,
                public.partners, public.coupons to anon, authenticated;
grant select on public.profiles, public.collection_point_staff, public.deliveries, public.delivery_transactions,
                public.eco_points_transactions, public.coupon_redemptions, public.notifications to authenticated;
grant update (first_name, last_name, role, is_active) on public.profiles to authenticated;
grant update (is_read) on public.notifications to authenticated;
grant insert, update, delete on public.electronic_devices, public.collection_points, public.accepted_devices,
                public.collection_point_staff, public.partners, public.coupons to authenticated;  -- RLS limita a admin
grant usage, select on all sequences in schema public to authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.public_stats() to anon, authenticated;
grant execute on function public.current_app_role(), public.is_admin(), public.is_staff_of(uuid),
  public.create_delivery(uuid, integer, integer, text, boolean, text), public.cancel_delivery(uuid),
  public.lookup_delivery(text), public.validate_delivery(text, boolean, text), public.redeem_coupon(uuid),
  public.admin_set_role(uuid, text), public.admin_set_active(uuid, boolean),
  public.admin_mark_redemption_used(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 9. Almacenamiento: bucket público de logos (solo admin escribe)
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public) values ('logos', 'logos', true) on conflict (id) do nothing;
    execute 'drop policy if exists logos_read on storage.objects';
    execute $p$create policy logos_read on storage.objects for select using (bucket_id = 'logos')$p$;
    execute 'drop policy if exists logos_admin_write on storage.objects';
    execute $p$create policy logos_admin_write on storage.objects for insert to authenticated with check (bucket_id = 'logos' and public.is_admin())$p$;
    execute 'drop policy if exists logos_admin_update on storage.objects';
    execute $p$create policy logos_admin_update on storage.objects for update to authenticated using (bucket_id = 'logos' and public.is_admin())$p$;
    execute 'drop policy if exists logos_admin_delete on storage.objects';
    execute $p$create policy logos_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'logos' and public.is_admin())$p$;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 10. Datos de demostración (catálogos). Todo lo marcado is_demo = true
--     es SIMULADO y se identifica así en la interfaz.
-- ---------------------------------------------------------------------
insert into public.electronic_devices (slug, name, category, waste_type, recyclable, points_per_unit, avg_weight_kg, has_battery, stores_data, preparation, safety, data_protection, damaged_advice) values
('celular', 'Celular', 'Comunicación', 'RAEE pequeño con batería de litio', true, 50, 0.20, true, true,
 'Retira la tarjeta SIM y la memoria microSD. Quita la funda y entrégalo apagado.',
 'No lo perfores ni lo calientes. Si la batería está inflada, colócalo en una bolsa sin aire y avísale al encargado.',
 'Haz una copia de seguridad, cierra sesión de tus cuentas (Google o Apple ID) y restablece a valores de fábrica.',
 'Si la pantalla está rota o la batería inflada, entrégalo igual: el gestor lo procesa por separado. No intentes repararlo.'),
('tableta', 'Tableta', 'Comunicación', 'RAEE pequeño con batería de litio', true, 70, 0.50, true, true,
 'Retira tarjetas de memoria, fundas y accesorios. Entrégala apagada.',
 'Evita golpes en la parte trasera, donde está la batería.',
 'Cierra sesión de tus cuentas, desvincula el equipo y restablece a valores de fábrica.',
 'Si la batería está hinchada, no la presiones; transpórtala en una caja rígida.'),
('laptop', 'Computadora portátil', 'Informática', 'RAEE de informática con batería', true, 150, 2.20, true, true,
 'Retira memorias USB y discos externos. Si la batería es removible, entrégala en la misma bolsa.',
 'Transpórtala cerrada. No la dejes al sol ni dentro de un vehículo caliente.',
 'Respalda tus archivos, cierra sesiones y formatea el disco. Si no enciende, pide la destrucción física del disco.',
 'Si no enciende, entrégala igual y marca la casilla "dañado" para que el disco se destruya.'),
('desktop', 'Computadora de escritorio', 'Informática', 'RAEE de informática', true, 200, 8.00, false, true,
 'Desconecta todos los cables. Puedes entregar solo la torre (CPU).',
 'Pesa bastante: cárgala con las dos manos y con la espalda recta.',
 'Formatea el disco duro o retíralo y entrégalo aparte para destrucción física.',
 'Si tiene piezas sueltas, ciérrala con cinta para que nada se caiga.'),
('cargador', 'Cargador y cables', 'Accesorios', 'RAEE pequeño (cobre y plástico)', true, 10, 0.15, false, false,
 'Enrolla los cables y amárralos con una liga o cinta.',
 'No entregues cargadores con cables pelados conectados a la corriente.',
 'No contiene datos personales.',
 'Los cables dañados también se reciclan por su cobre.'),
('bateria', 'Baterías y pilas', 'Energía', 'Residuo peligroso (litio, níquel, plomo)', true, 15, 0.05, true, false,
 'Cubre los polos con cinta adhesiva para evitar cortocircuitos. Entrégalas en una bolsa transparente.',
 'Nunca las tires a la basura común ni al fuego. Una batería de litio dañada puede incendiarse.',
 'No contiene datos personales.',
 'Si gotea o está inflada, no la toques con las manos descubiertas; colócala en una bolsa y entrégala de inmediato.'),
('audifonos', 'Audífonos', 'Audio', 'RAEE pequeño', true, 20, 0.10, true, false,
 'Entrégalos con su estuche de carga si son inalámbricos.',
 'Los inalámbricos tienen una batería pequeña: no los perfores.',
 'Desvincúlalos de tu teléfono antes de entregarlos.',
 'Aunque no funcionen, sus metales se recuperan.'),
('perifericos', 'Teclado y ratón', 'Informática', 'RAEE pequeño', true, 15, 0.60, false, false,
 'Retira las pilas si son inalámbricos y entrégalas por separado.',
 'Sin riesgos especiales.',
 'Si tiene receptor USB, inclúyelo.',
 'Se aceptan con teclas faltantes.'),
('monitor', 'Monitor', 'Informática', 'RAEE de pantalla', true, 120, 4.50, false, false,
 'Entrégalo con la pantalla protegida (una sábana o cartón).',
 'Los monitores antiguos (CRT) contienen plomo: no los rompas.',
 'No almacena datos personales.',
 'Si la pantalla está rota, envuélvela para evitar cortes.'),
('otros', 'Otros dispositivos electrónicos', 'Varios', 'RAEE pequeño', true, 25, 0.80, false, false,
 'Consolas, routers, calculadoras, controles remotos y similares. Retira las pilas.',
 'Si tiene batería interna, avísale al encargado.',
 'Si el aparato guarda cuentas (consolas, relojes inteligentes), restablécelo antes.',
 'Se aceptan aunque no funcionen.')
on conflict (slug) do nothing;

-- Puntos de recolección DE DEMOSTRACIÓN (ubicaciones aproximadas, no oficiales)
insert into public.collection_points (id, name, location, latitude, longitude, opening_time, closing_time, days, description, status, is_demo) values
('11111111-1111-4111-8111-000000000001', 'Edificio de Ingeniería (demo)', 'UNIBE, Edificio de Ingeniería, primer nivel', 18.47235, -69.91430, '08:00', '18:00', array['lun','mar','mie','jue','vie'], 'Contenedor junto a los laboratorios de TIC. Recibe equipos de informática y pequeños aparatos.', 'activo', true),
('11111111-1111-4111-8111-000000000002', 'Biblioteca central (demo)', 'UNIBE, Biblioteca, entrada principal', 18.47180, -69.91510, '08:00', '20:00', array['lun','mar','mie','jue','vie','sab'], 'Punto con mayor horario. Ideal para celulares, cargadores y audífonos.', 'activo', true),
('11111111-1111-4111-8111-000000000003', 'Cafetería principal (demo)', 'UNIBE, Plaza de la cafetería', 18.47285, -69.91475, '07:30', '16:00', array['lun','mar','mie','jue','vie'], 'Punto de paso diario. Recibe baterías, pilas y accesorios.', 'activo', true),
('11111111-1111-4111-8111-000000000004', 'Edificio de Medicina (demo)', 'UNIBE, Escuela de Medicina, vestíbulo', 18.47120, -69.91390, '08:00', '17:00', array['lun','mar','mie','jue','vie'], 'Recibe celulares, tabletas y laptops.', 'activo', true),
('11111111-1111-4111-8111-000000000005', 'Bienestar estudiantil (demo)', 'UNIBE, Oficina de Bienestar Estudiantil', 18.47250, -69.91560, '09:00', '15:00', array['lun','mie','vie'], 'Recibe monitores y equipos grandes con cita previa.', 'mantenimiento', true)
on conflict (id) do nothing;

insert into public.accepted_devices (point_id, device_id)
select p.id, d.id from public.collection_points p cross join public.electronic_devices d
where (p.id = '11111111-1111-4111-8111-000000000001' and d.slug in ('celular','tableta','laptop','desktop','cargador','perifericos','monitor','otros'))
   or (p.id = '11111111-1111-4111-8111-000000000002' and d.slug in ('celular','tableta','cargador','audifonos','bateria'))
   or (p.id = '11111111-1111-4111-8111-000000000003' and d.slug in ('bateria','cargador','audifonos','perifericos'))
   or (p.id = '11111111-1111-4111-8111-000000000004' and d.slug in ('celular','tableta','laptop','cargador'))
   or (p.id = '11111111-1111-4111-8111-000000000005' and d.slug in ('monitor','desktop','laptop','otros'))
on conflict do nothing;

insert into public.partners (id, name, description, address, is_active, is_demo) values
('22222222-2222-4222-8222-000000000001', 'Café Campus (demo)', 'Cafetería de especialidad frente al campus.', 'Av. Francia, Gazcue', true, true),
('22222222-2222-4222-8222-000000000002', 'Librería Punto Ñ (demo)', 'Libros, papelería y material de estudio.', 'Calle Santiago, Gazcue', true, true),
('22222222-2222-4222-8222-000000000003', 'Verde Bowl (demo)', 'Comida saludable para llevar.', 'Av. Independencia', true, true),
('22222222-2222-4222-8222-000000000004', 'TecnoFix (demo)', 'Reparación de celulares y computadoras.', 'Av. Máximo Gómez', true, true)
on conflict (id) do nothing;

do $seed$
begin
if not exists (select 1 from public.coupons) then
insert into public.coupons (partner_id, title, description, benefit, cost_points, expires_at, conditions, stock, is_active) values
('22222222-2222-4222-8222-000000000001', 'Café americano gratis', 'Un café americano de 12 oz.', 'Café gratis', 60, (current_date + interval '120 days')::date, 'Válido de lunes a viernes. Un cupón por visita.', 100, true),
('22222222-2222-4222-8222-000000000001', '20 % en desayunos', 'Descuento en cualquier desayuno del menú.', '20 % de descuento', 100, (current_date + interval '90 days')::date, 'No acumulable con otras promociones.', null, true),
('22222222-2222-4222-8222-000000000002', 'RD$200 en libros', 'Crédito para libros o papelería.', 'RD$200 de descuento', 180, (current_date + interval '150 days')::date, 'Compra mínima de RD$600.', 50, true),
('22222222-2222-4222-8222-000000000003', 'Bowl a mitad de precio', 'Cualquier bowl del menú al 50 %.', '50 % de descuento', 220, (current_date + interval '60 days')::date, 'Válido de 2:00 a 5:00 p. m.', 40, true),
('22222222-2222-4222-8222-000000000004', 'Diagnóstico gratis', 'Revisión de tu celular o laptop sin costo.', 'Diagnóstico gratis', 120, (current_date + interval '180 days')::date, 'No incluye piezas ni mano de obra.', null, true),
('22222222-2222-4222-8222-000000000004', '15 % en reparación de pantalla', 'Descuento en el cambio de pantalla de celulares.', '15 % de descuento', 300, (current_date + interval '180 days')::date, 'Sujeto a disponibilidad de la pieza.', 25, true);
end if;
end $seed$;

-- ---------------------------------------------------------------------
-- 11. Permisos para lectura pública: las políticas RLS de catálogos
--     llaman a is_admin(), por eso anon también debe poder ejecutarlas.
-- ---------------------------------------------------------------------
grant execute on function public.current_app_role(), public.is_admin(), public.is_staff_of(uuid) to anon;
update public.electronic_devices set preparation = replace(preparation, 'Consoles,', 'Consolas,') where slug = 'otros';
-- Ubicaciones de demostración dentro del campus de UNIBE (Av. Francia 129, Gazcue). Aproximadas, no oficiales.
update public.collection_points as c set latitude = v.lat, longitude = v.lng
from (values
  ('11111111-1111-4111-8111-000000000001'::uuid, 18.47510, -69.90975),
  ('11111111-1111-4111-8111-000000000002'::uuid, 18.47470, -69.90925),
  ('11111111-1111-4111-8111-000000000003'::uuid, 18.47500, -69.90935),
  ('11111111-1111-4111-8111-000000000004'::uuid, 18.47455, -69.90975),
  ('11111111-1111-4111-8111-000000000005'::uuid, 18.47525, -69.90945)
) as v(id, lat, lng) where c.id = v.id;
