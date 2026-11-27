# EcoCanje

Plataforma web para reciclar aparatos electrónicos en la comunidad de la **Universidad Iberoamericana (UNIBE)**. El usuario consulta los puntos de recolección, registra su entrega, recibe un **código QR único**, el encargado del punto lo escanea y valida, y el sistema acredita **EcoPuntos** que se canjean por cupones en comercios aliados.

Proyecto académico · Formulación y Evaluación de Proyectos (II4440-01) · Grupo 5: Rosalía Robles, Sara Mendoza, Karla Báez y Luis Merejildo.

---

## Funcionalidades

| Módulo | Qué hace |
|---|---|
| Página de inicio | Propuesta de valor, cómo funciona, beneficios, cifras de impacto leídas de la base de datos, puntos y comercios aliados |
| Cuentas | Registro, inicio y cierre de sesión, recuperación y restablecimiento de contraseña, sesión persistente y rutas protegidas |
| Mapa | Leaflet + OpenStreetMap con los puntos, horarios, días, aparatos aceptados, estado y filtros por aparato y disponibilidad |
| Guía «¿Qué hago con esto?» | Tipo de residuo, si se recicla, dónde entregarlo, preparación, seguridad, borrado de datos y qué hacer si está dañado o tiene batería |
| Entregas con QR | El usuario registra la entrega y obtiene un QR con un token aleatorio (sin datos personales). El encargado lo escanea con la cámara, revisa y valida o rechaza |
| EcoPuntos | Se acreditan en el servidor, en una transacción, según la tabla de puntos por aparato. Un QR no puede usarse dos veces |
| Recompensas | Catálogo de cupones, canje con verificación de saldo, código único de cupón y protección contra canjes duplicados y saldos negativos |
| Panel del encargado | Entregas pendientes de sus puntos, escáner QR, historial y estadísticas |
| Panel administrativo | Resumen, usuarios (roles y activación), puntos, encargados, comercios (con logotipo), cupones y canjes, entregas, EcoPuntos por aparato y reportes con gráficos y exportación CSV |
| PWA | Instalable, con service worker, caché de recursos estáticos y aviso sin conexión. Las entregas, validaciones y canjes nunca se simulan sin conexión |

## Tecnologías

- **Frontend:** React 18, Vite, TypeScript (estricto), Tailwind CSS, React Router, Lucide, Recharts, Leaflet, qrcode.react, html5-qrcode, vite-plugin-pwa
- **Backend:** Supabase Auth, PostgreSQL con Row Level Security, funciones `SECURITY DEFINER` para las operaciones sensibles, Storage para logotipos
- **Despliegue:** GitHub + Vercel

## Arquitectura y seguridad

```
src/
  components/ui        componentes reutilizables (botones, formularios, tablas, modales, avisos)
  components/layout    navegación pública, área privada (barra lateral y navegación inferior móvil), guardas de rutas
  components/PointsMap mapa Leaflet
  context/AuthContext  sesión y perfil
  lib/                 cliente Supabase, servicios (api.ts), tipos, formato
  pages/               inicio, mapa, guía, autenticación, usuario, encargado, administración
supabase/
  schema.sql           tablas, índices, funciones, triggers, RLS, permisos, bucket y datos de demo
  demo_users.sql       roles y movimientos de las cuentas de demostración
tests/db.test.mjs      37 pruebas de base de datos (flujos, roles y RLS) con PGlite
```

La seguridad no depende de ocultar botones:

- **RLS en todas las tablas.** Cada usuario solo lee sus entregas, movimientos, canjes y notificaciones; el encargado solo ve las entregas de sus puntos; el administrador ve todo.
- **Las entregas, validaciones, acreditaciones y canjes no se pueden escribir directamente**: solo mediante funciones del servidor (`create_delivery`, `validate_delivery`, `redeem_coupon`…) que validan rol, estado y saldo, bloquean filas (`FOR UPDATE`) y registran la transacción.
- Un **índice único** impide acreditar dos veces la misma entrega y una restricción `CHECK` impide saldos negativos.
- El rol, el estado y el saldo del perfil están protegidos por un trigger: nadie puede asignarse otro rol ni modificar sus puntos. El rol inicial siempre es `usuario`.
- El cliente solo usa la clave `anon`. La clave `service_role` nunca se usa en el frontend.

### Tablas

`profiles`, `collection_points`, `collection_point_staff`, `electronic_devices`, `accepted_devices`, `deliveries`, `delivery_transactions` (bitácora de estados), `eco_points_transactions`, `partners`, `coupons`, `coupon_redemptions`, `notifications`.

## Roles

| Rol | Puede |
|---|---|
| `usuario` | Consultar información, gestionar su perfil, registrar y cancelar entregas, ver su saldo e historial y canjear cupones |
| `encargado` | Lo anterior, más ver las entregas de **sus** puntos, escanear y validar o rechazar QR y ver estadísticas de sus puntos |
| `admin` | Gestionar usuarios y roles, puntos, encargados, comercios, cupones, valores de EcoPuntos, entregas y reportes |

## Instalación local

Requisitos: Node.js 18 o superior y un proyecto de Supabase (gratis).

```bash
npm install
cp .env.example .env.local   # completa VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY
npm run dev                  # http://localhost:5173
```

Otros comandos: `npm run build` (TypeScript + compilación), `npm run test:db` (pruebas de base de datos), `npm run icons` (regenera los íconos de la PWA).

## Configurar Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. **SQL Editor → New query**: pega el contenido de `supabase/schema.sql` y pulsa **Run**.
3. **Project Settings → API**: copia la *Project URL* y la clave *anon public* en las variables de entorno.
4. **Authentication → URL Configuration**: en *Site URL* pon la URL de Vercel y agrégala también en *Redirect URLs* (`https://tu-app.vercel.app/**`). Así funcionan la confirmación de correo y la recuperación de contraseña.
5. Opcional para la demostración: en **Authentication → Providers → Email** puedes desactivar *Confirm email* para que las cuentas nuevas entren sin confirmar el correo. El servicio de correo incluido en Supabase tiene un límite bajo de envíos por hora; para producción configura un SMTP propio.

### Cuentas de demostración

Las contraseñas no se guardan en el repositorio.

1. En **Authentication → Users → Add user → Create new user** crea estas cuentas (marca *Auto Confirm User*) con contraseñas que elijas:
   - `usuario@ecocanje.demo`
   - `encargado@ecocanje.demo`
   - `admin@ecocanje.demo`
   - Opcionales, para que las estadísticas tengan más datos: `ana@ecocanje.demo`, `pedro@ecocanje.demo`, `laura@ecocanje.demo`
   Atajo: en lugar de crearlas a mano, edita la contraseña en `supabase/demo_accounts.sql` y ejecútalo en el SQL Editor; crea las 6 cuentas confirmadas.
2. En **SQL Editor** ejecuta `supabase/demo_users.sql`. Asigna los roles, asigna al encargado los puntos *Edificio de Ingeniería* y *Biblioteca central* y crea entregas, transacciones y un canje de ejemplo. Se puede ejecutar de nuevo cuando quieras reiniciar la demo.

Todo lo creado como demostración (puntos, comercios y entregas) lleva `is_demo = true` y se muestra con la etiqueta **Demo** en la interfaz. Las ubicaciones de los puntos son aproximadas y no oficiales.

## Desplegar en Vercel

1. Sube el repositorio a GitHub.
2. En Vercel: **Add New → Project**, importa el repositorio `ecocanje` (Vercel detecta Vite).
3. Opcional: en **Environment Variables** agrega `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` si quieres usar otro proyecto de Supabase. Si no las defines, la app usa el proyecto de EcoCanje configurado en `src/lib/supabase.ts` (URL y clave *publishable*, que son públicas por diseño y están protegidas por RLS).
4. **Deploy**. Copia la URL resultante en Supabase → Authentication → URL Configuration.

`vercel.json` ya incluye la regla para que las rutas de la aplicación funcionen al recargar y cabeceras de seguridad básicas (incluido el permiso de cámara para el escáner).

## Pruebas

```bash
npm run test:db
```

Ejecuta el esquema completo en PostgreSQL (PGlite) simulando el entorno de Supabase y verifica, entre otros: que el registro nunca asigna rol de administrador, que un usuario no puede cambiar su rol ni su saldo, que el QR es único y no se valida dos veces, que los puntos se acreditan una sola vez, que un encargado no puede validar ni ver entregas de puntos no asignados, que no se puede canjear sin saldo, que los canjes duplicados se bloquean y que solo el administrador gestiona puntos y roles.
