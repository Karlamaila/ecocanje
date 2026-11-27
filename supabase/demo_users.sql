-- =====================================================================
-- EcoCanje · Cuentas y movimientos de DEMOSTRACIÓN
--
-- Paso previo (manual, en Supabase → Authentication → Users → Add user →
-- "Create new user", marcando "Auto Confirm User"):
--   usuario@ecocanje.demo     (rol usuario)
--   encargado@ecocanje.demo   (rol encargado)
--   admin@ecocanje.demo       (rol admin)
--   ana@ecocanje.demo, pedro@ecocanje.demo, laura@ecocanje.demo (usuarios extra para estadísticas)
-- Las contraseñas las eliges tú: NO se guardan en este repositorio.
--
-- Luego ejecuta este script en SQL Editor. Se puede ejecutar varias veces:
-- borra y vuelve a crear solo los movimientos marcados como demo.
-- =====================================================================
do $$
declare
  v_user uuid; v_staff uuid; v_admin uuid;
  v_extra uuid[];
  v_u uuid;
  v_dev record;
  v_point uuid;
  v_points uuid[] := array['11111111-1111-4111-8111-000000000001','11111111-1111-4111-8111-000000000002',
                           '11111111-1111-4111-8111-000000000003','11111111-1111-4111-8111-000000000004']::uuid[];
  v_del uuid;
  v_qty int;
  v_pts int;
  v_when timestamptz;
  v_status text;
  i int;
  v_bal int;
begin
  perform set_config('ecocanje.internal', 'on', true);

  select id into v_user  from public.profiles where email = 'usuario@ecocanje.demo';
  select id into v_staff from public.profiles where email = 'encargado@ecocanje.demo';
  select id into v_admin from public.profiles where email = 'admin@ecocanje.demo';
  if v_user is null or v_staff is null or v_admin is null then
    raise exception 'Crea primero las cuentas usuario@, encargado@ y admin@ecocanje.demo en Authentication → Users';
  end if;
  select array_agg(id) into v_extra from public.profiles where email in ('ana@ecocanje.demo','pedro@ecocanje.demo','laura@ecocanje.demo');

  update public.profiles set first_name = 'María',  last_name = 'Pérez (demo)',    role = 'usuario'   where id = v_user;
  update public.profiles set first_name = 'Carlos', last_name = 'Gómez (demo)',    role = 'encargado' where id = v_staff;
  update public.profiles set first_name = 'Admin',  last_name = 'EcoCanje (demo)', role = 'admin'     where id = v_admin;
  update public.profiles set last_name = 'Demo', first_name = initcap(split_part(email, '@', 1)) where id = any(coalesce(v_extra, '{}'));

  insert into public.collection_point_staff (point_id, user_id) values
    ('11111111-1111-4111-8111-000000000001', v_staff),
    ('11111111-1111-4111-8111-000000000002', v_staff)
  on conflict do nothing;

  -- limpiar movimientos demo previos
  delete from public.eco_points_transactions where delivery_id in (select id from public.deliveries where is_demo)
     or redemption_id in (select r.id from public.coupon_redemptions r join public.profiles p on p.id = r.user_id
                          where p.email like '%@ecocanje.demo');
  delete from public.coupon_redemptions where user_id in (select id from public.profiles where email like '%@ecocanje.demo');
  delete from public.deliveries where is_demo;
  update public.profiles set eco_points = 0 where email like '%@ecocanje.demo';

  -- entregas distribuidas en los últimos 4 meses
  for i in 1..42 loop
    v_u := case when i % 3 = 0 or v_extra is null then v_user else v_extra[1 + (i % array_length(v_extra, 1))] end;
    select * into v_dev from public.electronic_devices order by md5(i::text || id::text) limit 1;
    select a.point_id into v_point from public.accepted_devices a
      where a.device_id = v_dev.id and a.point_id = any(v_points) order by md5(i::text || a.point_id::text) limit 1;
    continue when v_point is null;
    v_qty := 1 + (i % 3);
    v_when := now() - ((120 - i * 2.7) || ' days')::interval;
    v_status := case when i > 39 then 'pendiente' when i % 11 = 0 then 'rechazada' when i % 13 = 0 then 'cancelada' else 'validada' end;
    v_pts := case when v_status = 'validada' then v_dev.points_per_unit * v_qty else 0 end;

    insert into public.deliveries (code, user_id, point_id, device_id, quantity, estimated_weight_kg, condition, data_erased,
                                   status, points_awarded, validated_by, validated_at, rejection_reason, is_demo, created_at)
    values (replace(gen_random_uuid()::text,'-','') || replace(gen_random_uuid()::text,'-',''), v_u, v_point, v_dev.id, v_qty,
            round(v_dev.avg_weight_kg * v_qty, 2), 'usado', v_dev.stores_data, v_status, v_pts,
            case when v_status in ('validada','rechazada') then v_staff end,
            case when v_status in ('validada','rechazada') then v_when + interval '20 minutes' end,
            case when v_status = 'rechazada' then 'El aparato no corresponde al tipo registrado (demo)' end,
            true, v_when)
    returning id into v_del;

    insert into public.delivery_transactions (delivery_id, from_status, to_status, actor_id, note, created_at)
      values (v_del, null, 'pendiente', v_u, 'Entrega registrada (demo)', v_when);
    if v_status <> 'pendiente' then
      insert into public.delivery_transactions (delivery_id, from_status, to_status, actor_id, note, created_at)
        values (v_del, 'pendiente', v_status, case when v_status = 'cancelada' then v_u else v_staff end, 'Movimiento de demostración', v_when + interval '20 minutes');
    end if;
    if v_status = 'validada' then
      update public.profiles set eco_points = eco_points + v_pts where id = v_u returning eco_points into v_bal;
      insert into public.eco_points_transactions (user_id, amount, type, delivery_id, balance_after, description, created_at)
        values (v_u, v_pts, 'acreditacion', v_del, v_bal, 'Entrega validada (demo): ' || v_qty || ' × ' || v_dev.name, v_when + interval '20 minutes');
    end if;
  end loop;

  -- un canje de ejemplo para la usuaria demo
  declare v_c record; v_red uuid;
  begin
    select * into v_c from public.coupons where is_active order by cost_points limit 1;
    select eco_points into v_bal from public.profiles where id = v_user;
    if v_c.id is not null and v_bal >= v_c.cost_points then
      insert into public.coupon_redemptions (coupon_id, user_id, code, points_spent, created_at)
        values (v_c.id, v_user, 'EC-DEMO' || upper(substr(md5(random()::text), 1, 4)), v_c.cost_points, now() - interval '10 days')
        returning id into v_red;
      update public.profiles set eco_points = eco_points - v_c.cost_points where id = v_user returning eco_points into v_bal;
      insert into public.eco_points_transactions (user_id, amount, type, redemption_id, balance_after, description, created_at)
        values (v_user, -v_c.cost_points, 'canje', v_red, v_bal, 'Canje (demo): ' || v_c.title, now() - interval '10 days');
    end if;
  end;

  perform set_config('ecocanje.internal', 'off', true);
  raise notice 'Datos de demostración listos';
end $$;
