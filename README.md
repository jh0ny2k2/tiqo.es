# Tiqo — SaaS de Reservas para Barberías

Plataforma multi-tenant de gestión de citas para barberías, peluquerías y negocios de servicios.

## Stack

- **Next.js 16** (App Router)
- **TypeScript** (strict)
- **Tailwind CSS v4**
- **Supabase** (PostgreSQL + Auth + RLS)

---

## Inicio rápido

### 1. Instalar dependencias

```bash
npm install
```

### 2. Configurar Supabase

Crea un proyecto en [supabase.com](https://supabase.com) y copia las credenciales:

```bash
cp .env.example .env.local
```

Edita `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 3. Ejecutar migraciones en Supabase

Copia y ejecuta el contenido de `supabase/migrations/001_initial_schema.sql` en el **SQL Editor** de tu proyecto Supabase.

### 4. Cargar datos de demo (opcional)

En el SQL Editor, edita `supabase/seed.sql`:
- Reemplaza `YOUR_USER_ID` con el UUID de un usuario registrado.
- Ejecuta el script.

### 5. Ejecutar en desarrollo

```bash
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000)

---

## Estructura del proyecto

```
src/
├── app/
│   ├── page.tsx                    # Landing page pública
│   ├── auth/
│   │   ├── login/                  # Inicio de sesión
│   │   ├── register/               # Registro
│   │   ├── onboarding/             # Crear negocio
│   │   └── callback/               # Auth callback
│   ├── negocio/[slug]/
│   │   ├── page.tsx                # Perfil público del negocio
│   │   └── reservar/page.tsx       # Flujo de reservas
│   ├── dashboard/
│   │   ├── page.tsx                # Dashboard home
│   │   ├── calendar/               # Calendario semanal
│   │   ├── appointments/           # Gestión de citas
│   │   ├── services/               # Gestión de servicios
│   │   ├── employees/              # Gestión de empleados
│   │   ├── customers/              # Listado de clientes
│   │   └── settings/               # Configuración
│   └── mi-cuenta/citas/            # Citas del cliente
├── components/
│   ├── ui/                         # Componentes base (Button, Card, Input...)
│   ├── booking/                    # Flujo de reservas
│   └── dashboard/                  # Panel de control
├── lib/
│   ├── supabase/                   # Clientes server/client
│   └── utils/                      # Helpers y utilidades
└── types/
    └── database.ts                 # Tipos TypeScript de la BD
```

---

## Base de datos

El esquema incluye 14 tablas con RLS (Row Level Security):

| Tabla | Descripción |
|-------|-------------|
| `businesses` | Negocios/barberías |
| `business_members` | Relación usuario↔negocio con rol |
| `employees` | Profesionales |
| `services` | Servicios con precio y duración |
| `employee_services` | Qué servicios realiza cada empleado |
| `business_hours` | Horario del negocio |
| `employee_hours` | Horario individual |
| `blocked_times` | Bloqueos de calendario |
| `customers` | Clientes por negocio |
| `appointments` | Citas (con exclusión temporal anti-solapamiento) |
| `appointment_status_history` | Historial de cambios de estado |
| `reviews` | Valoraciones |
| `subscriptions` | Plan SaaS (lista para Stripe) |
| `notifications_log` | Log de notificaciones enviadas |

### Anti-race condition

Las citas se crean via `create_appointment_safely()`, una función RPC de PostgreSQL que usa `SELECT FOR UPDATE` para bloquear el rango temporal y un constraint de exclusión con `tstzrange` que impide solapamientos.

---

## Roles de usuario

| Rol | Acceso |
|-----|--------|
| `owner` | Dashboard completo: citas, servicios, empleados, clientes, configuración |
| `employee` | Calendario propio y citas asignadas |
| `customer` | Reservas propias y su historial |

---

## Multi-tenancy

Cada tabla con datos de negocio tiene `business_id`. Las políticas RLS garantizan que los datos de un negocio son inaccesibles desde otro. La función helper `is_business_member(bid, role)` verifica el rol del usuario en tiempo de ejecución de la política.

---

## Planes SaaS (preparados para Stripe)

| Plan | Precio | Límites |
|------|--------|---------|
| Free | 0 €/mes | 1 profesional |
| Pro | 14,99 €/mes | Ilimitado + recordatorios + estadísticas |
| Business | 29,99 €/mes | Multi-ubicación + API |

La tabla `subscriptions` está lista para conectar con Stripe cuando sea necesario.

---

## Notificaciones

La arquitectura de notificaciones está diseñada para ser agnóstica al canal. La tabla `notifications_log` registra el canal utilizado (`email`, `whatsapp`, `sms`). Actualmente preparada para email; WhatsApp/SMS se pueden integrar sin tocar la lógica de reservas.

---

## Comandos útiles

```bash
npm run dev      # Desarrollo
npm run build    # Build de producción
npm run lint     # Linter
```
