-- =====================================================================
-- EcoCanje · Crear las cuentas de prueba directamente por SQL (alternativa a
-- crearlas una por una en Authentication → Users).
-- 1) Escribe la contraseña entre las comillas de la variable pwd (misma para las 6 cuentas).
-- 2) Ejecuta este script y luego supabase/demo_users.sql.
-- No guardes contraseñas reales en el repositorio.
-- =====================================================================
do $$
declare
  pwd text := 'ESCRIBE_AQUI_LA_CONTRASENA';
  e text;
  uid uuid;
begin
  if pwd = 'ESCRIBE_AQUI_LA_CONTRASENA' or length(pwd) < 4 then
    raise exception 'Escribe una contraseña (mínimo 4 caracteres) en la variable pwd';
  end if;
  foreach e in array array['usuario@ecocanje.demo','encargado@ecocanje.demo','admin@ecocanje.demo',
                           'ana@ecocanje.demo','pedro@ecocanje.demo','laura@ecocanje.demo'] loop
    if not exists (select 1 from auth.users where email = e) then
      uid := gen_random_uuid();
      insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                              raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                              confirmation_token, email_change, email_change_token_new, recovery_token)
      values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', e,
              extensions.crypt(pwd, extensions.gen_salt('bf')), now(),
              '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
      insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
      values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', e, 'email_verified', true),
              'email', now(), now(), now());
    end if;
  end loop;
end $$;
