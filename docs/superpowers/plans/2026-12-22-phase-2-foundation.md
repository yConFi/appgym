# Fase 2: proyecto base — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** una app instalada en el iPhone en la que solo entra su dueño, con un primer dato protegido por RLS que se ve igual en el PC.

**Architecture:** páginas estáticas de Next.js sin datos personales en el HTML. El navegador inicia sesión y habla con Supabase directamente; RLS decide qué filas existen para cada usuario. `settings` es la primera tabla y fija el patrón de las siguientes.

**Tech Stack:** Next.js 16.5.3, React 19, TypeScript 6.0.x, Tailwind CSS 4.3.x, `@supabase/supabase-js` 2.121.0, Supabase CLI 3.7.0, Vitest 5.1.x, Playwright 1.66.x.

**Spec:** `docs/superpowers/specs/2026-12-22-training-pwa-design.md`

## Global Constraints

- Interfaz en español. Código, variables y commits en inglés.
- Fechas de negocio en Europe/Madrid. iOS 18.4 o posterior.
- Repositorio público: sin secretos, tokens ni datos personales, tampoco en el historial. El correo de los commits es el `noreply` de GitHub.
- RLS en todas las tablas de `public`; `anon` no tiene permisos sobre ellas.
- Variables: solo `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. La clave `sb_secret_…` no se usa ni en Vercel ni en el código de la app.
- Colores y tipografía: tabla de la sección 12 del diseño. Contraste AA.
- Prohibido: peso corporal, calorías, IMC, rachas, tono de culpa, scripts de terceros.
- Versiones exactas en `package.json`. TypeScript se queda en 6.0.x: `typescript-eslint` 8.77.0 exige `<6.1.0`, así que TypeScript 7 aún no sirve.
- Mensajes de commit con la línea de atribución de la sesión.

## Decisiones de esta fase

| Decisión | Motivo |
|---|---|
| Sesión en el navegador con `supabase-js`, sin `@supabase/ssr` ni `proxy.ts` | Un control en el servidor impediría abrir la app sin conexión. Las páginas no contienen datos; los protege RLS |
| Service worker en la fase 3 | iPhone permite instalar sin él; se añade junto con el uso sin conexión. Serwist requiere `@serwist/turbopack` con el empaquetador actual |
| CSP inicial con `'unsafe-inline'` en `script-src` | Los nonces obligan a generar cada página en el servidor y la alternativa (SRI) es experimental. El resto de la CSP es estricta; se revisa en la fase 7 |
| Solo la tabla `settings` | Las demás llegan con la función que las usa, con el mismo patrón y una prueba que detecta tablas sin RLS |
| Variables de Supabase solo en Production de Vercel | Las vistas previas no deben tocar los datos reales |
| GitHub Actions | Repite las pruebas en cada subida |

## Review Focus

1. Abrir sin red con el token caducado: entra en modo sin conexión, no expulsa al login (tarea 4).
2. Doble toque en "Entrar" o "Guardar": un solo envío (tareas 4 y 5).
3. Contraseña incorrecta frente a falta de red: mensajes distintos, sin revelar si el correo existe (tarea 4).
4. Entre las 00:00 y las 02:00 en Madrid: la fecha es la de Madrid, no la UTC (tarea 5).
5. Faltan las variables de entorno: aviso legible, no pantalla en blanco (tarea 4).

## Archivos

| Ruta | Responsabilidad |
|---|---|
| `src/app/layout.tsx`, `globals.css`, `manifest.ts` | Carcasa, tokens visuales, instalación |
| `src/app/login/page.tsx` | Entrar |
| `src/app/(app)/layout.tsx`, `page.tsx`, `ajustes/page.tsx` | Zona privada: Hoy y Ajustes |
| `src/components/` | `AuthGate`, `LoginForm`, `SettingsForm`, `ThemeToggle`, `TallyMarks`, `BottomNav` |
| `src/lib/env.ts`, `src/lib/supabase/client.ts` | Configuración y cliente |
| `src/lib/auth/access.ts`, `errors.ts` | Decisión de acceso y mensajes |
| `src/lib/dates.ts` | Fecha de Madrid |
| `src/lib/settings/repository.ts` | Leer y guardar ajustes |
| `supabase/migrations/`, `supabase/tests/` | Esquema, RLS y pruebas |
| `e2e/`, `scripts/` | Pruebas de extremo a extremo, usuarios locales e iconos |
| `.github/workflows/ci.yml` | Pruebas en cada subida |

---

### Task 1: Proyecto y herramientas

**Files:** Create: proyecto Next.js en la raíz, `vitest.config.ts`, `.env.example`, `.gitattributes`, `src/lib/env.ts`. Test: `src/lib/env.test.ts`

**Interfaces:** Produces: `readPublicEnv(source: Record<string, string | undefined>): { url: string; key: string } | null`; scripts `lint`, `typecheck`, `test`, `build`, `test:db`, `e2e`.

- [ ] **Step 1:** `git init -b main`. Configurar **solo en este repositorio** `user.email` con el `noreply` obtenido de `gh api user`.
- [ ] **Step 2:** Generar con `create-next-app@16.5.3` en una carpeta temporal (TypeScript, Tailwind, ESLint, App Router, `src/`, alias `@/*`, sin Cache Components ni React Compiler), copiar a la raíz conservando `docs/`, fijar versiones exactas e instalar TypeScript 6.0.x.
- [ ] **Step 3:** Añadir Vitest y los scripts. `.gitignore` excluye `.env*` salvo `.env.example`, que lleva los dos nombres sin valores.
- [ ] **Step 4:** Prueba que falla:

```ts
test('returns null when a value is missing or blank', () => {
  expect(readPublicEnv({ NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co' })).toBeNull()
  expect(readPublicEnv({ NEXT_PUBLIC_SUPABASE_URL: ' ', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'k' })).toBeNull()
})
test('rejects a secret key', () => {
  expect(() => readPublicEnv({ NEXT_PUBLIC_SUPABASE_URL: 'https://x.supabase.co', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_x' })).toThrow()
})
```

- [ ] **Step 5:** Implementar `readPublicEnv`. Ejecutar a la vez `npm run lint`, `npm run typecheck` y `npm test`; después `npm run build`. Esperado: todo pasa.
- [ ] **Step 6:** Commit `chore: scaffold Next.js project with tooling`, incluidos los documentos de diseño y plan.

### Task 2: Identidad Magnesia e instalación

**Files:** Create: `src/app/manifest.ts`, `src/components/TallyMarks.tsx`, `src/components/ThemeToggle.tsx`, `src/lib/theme.ts`, `scripts/generate-icons.mjs`, `public/icons/*`. Modify: `src/app/layout.tsx`, `src/app/globals.css`. Test: `src/lib/theme.test.ts`, `src/lib/contrast.test.ts`

**Interfaces:** Produces: `type Theme = 'system' | 'light' | 'dark'`; `parseTheme(value: string | null): Theme`; `<TallyMarks done={number} total={number} />` con texto accesible `"{done} de {total} series"`; variables CSS `--bg`, `--panel`, `--text`, `--action`, `--on-action`, `--pending`.

- [ ] **Step 1:** Pruebas que fallan: `parseTheme('dark') === 'dark'`; `parseTheme(null)` y `parseTheme('x')` dan `'system'`; texto sobre fondo, texto sobre panel y texto sobre acción alcanzan 4,5:1 en ambos temas.
- [ ] **Step 2:** Implementar los tokens. El tema se guarda en `localStorage` (`magnesia.theme`) y se aplica como `data-theme` en `<html>` antes de pintar, para evitar un destello.
- [ ] **Step 3:** Cargar Bricolage Grotesque con `next/font/google`, que la sirve desde la propia app.
- [ ] **Step 4:** Manifest: `name` y `short_name` "Magnesia", `lang` `es`, `display` `standalone`, `start_url` y `scope` `/`. Iconos con trazos de tiza sobre ciruela: 180, 192, 512 y 512 *maskable*. `viewport-fit=cover`, zonas seguras y campos de 16 px o más para que iOS no haga zoom.
- [ ] **Step 5:** Pruebas y compilación pasan. Commit `feat: add Magnesia theme and web app manifest`.

### Task 3: Base de datos y RLS

**Files:** Create: `supabase/config.toml`, `supabase/migrations/<timestamp>_create_settings.sql`, `supabase/tests/settings_rls_test.sql`, `supabase/tests/all_tables_rls_test.sql`, `src/lib/supabase/database.types.ts` (generado)

**Interfaces:** Produces: tabla `public.settings`.

- [ ] **Step 1:** `npx supabase init` y `npx supabase start`. En `config.toml`, `[auth] enable_signup = false`.
- [ ] **Step 2:** Pruebas pgTAP que fallan, con dos usuarios creados dentro de una transacción que se deshace:

```sql
-- como usuario 1
select results_eq('select count(*) from public.settings', array[1::bigint], 'sees only own row');
select throws_ok($$insert into public.settings (id, user_id) values ('<user2>', '<user2>')$$, '42501', null, 'cannot insert for another user');
select is_empty($$update public.settings set routine_start = '2030-01-01' where user_id = '<user2>' returning 1$$, 'cannot update another user');
select throws_ok('delete from public.settings', '42501', null, 'cannot delete');
-- como anon
select throws_ok('select * from public.settings', '42501', null, 'anon has no access');
-- all_tables_rls_test.sql
select is_empty($$select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r','p') and not relrowsecurity$$, 'every public table has RLS');
```

- [ ] **Step 3:** `npx supabase test db`. Esperado: falla porque no existe `settings`.
- [ ] **Step 4:** Migración:

```sql
create table public.settings (
  id uuid primary key,
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  routine_start date,
  run_start date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint settings_id_is_user check (id = user_id)
);
alter table public.settings enable row level security;
revoke all on public.settings from anon, authenticated;
grant select, insert, update on public.settings to authenticated;
create policy settings_select on public.settings for select to authenticated using ((select auth.uid()) = user_id);
create policy settings_insert on public.settings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy settings_update on public.settings for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
```

El tema queda en cada dispositivo en esta fase; se sincronizará en la 3.

- [ ] **Step 5:** `npx supabase db reset` (solo la base local) y repetir las pruebas: pasan. Desactivar RLS a propósito en local y comprobar que **fallan**; restaurar.
- [ ] **Step 6:** Generar los tipos con `npx supabase gen types typescript --local`. Commit `feat: add settings table with row level security`.

### Task 4: Entrar y salir

**Files:** Create: `src/lib/supabase/client.ts`, `src/lib/auth/access.ts`, `src/lib/auth/errors.ts`, `src/components/AuthGate.tsx`, `src/components/LoginForm.tsx`, `src/app/login/page.tsx`, `src/app/(app)/layout.tsx`, `src/app/(app)/page.tsx`, `scripts/create-local-users.mjs`, `playwright.config.ts`. Test: `src/lib/auth/access.test.ts`, `src/lib/auth/errors.test.ts`, `e2e/auth.spec.ts`

**Interfaces:**
- Consumes: `readPublicEnv`, `Database`.
- Produces: `getSupabase(): SupabaseClient<Database> | null` (instancia única); `resolveAccess(input: { hasSession: boolean; networkError: boolean; lastUserId: string | null }): 'signed-in' | 'offline' | 'signed-out'`; `loginErrorMessage(error: { status?: number; code?: string }): string`; `useUser(): { id: string; offline: boolean }`.

- [ ] **Step 1:** Pruebas unitarias que fallan:

```ts
expect(resolveAccess({ hasSession: true, networkError: false, lastUserId: 'a' })).toBe('signed-in')
expect(resolveAccess({ hasSession: false, networkError: true, lastUserId: 'a' })).toBe('offline')
expect(resolveAccess({ hasSession: false, networkError: true, lastUserId: null })).toBe('signed-out')
expect(resolveAccess({ hasSession: false, networkError: false, lastUserId: 'a' })).toBe('signed-out')

expect(loginErrorMessage({ status: 400, code: 'invalid_credentials' })).toBe('El correo o la contraseña no son correctos.')
expect(loginErrorMessage({ status: 429 })).toBe('Demasiados intentos. Espera unos minutos y vuelve a probar.')
expect(loginErrorMessage({ status: 0 })).toBe('No hay conexión. Comprueba la red y vuelve a probar.')
expect(loginErrorMessage({ status: 500 })).toBe('No se ha podido entrar. Vuelve a probar en un momento.')
```

- [ ] **Step 2:** Implementar ambas funciones. `resolveAccess` se ofrece al dueño como ejercicio de 5-10 líneas; si no quiere, la escribe quien implementa.
- [ ] **Step 3:** `create-local-users.mjs` crea dos usuarios de prueba con contraseñas aleatorias, las escribe en `.env.test.local` (ignorado por git) y se niega a ejecutarse si la URL no es `127.0.0.1` o `localhost`.
- [ ] **Step 4:** Pruebas Playwright que fallan, en WebKit con tamaño de iPhone y Chromium de escritorio:
  - sin sesión, `/` lleva a `/login`;
  - con credenciales correctas se ve "Hoy", y tras recargar se sigue dentro;
  - con contraseña incorrecta se ve el mensaje exacto;
  - un doble clic en "Entrar" produce una sola petición a `/auth/v1/token`;
  - con token caducado y red cortada se ve "Hoy" con "Sin conexión";
  - cerrar sesión lleva a `/login` y borra las claves de sesión de `localStorage`;
  - `signUp` directo contra la API local devuelve error.
- [ ] **Step 5:** Implementar el cliente, `AuthGate`, `LoginForm` (`autocomplete` `username` y `current-password`) y las páginas. Sin variables se muestra "Falta la configuración de la app." "Hoy" solo indica que la rutina llega en la próxima versión.
- [ ] **Step 6:** Pruebas unitarias y e2e pasan. Commit `feat: add private sign-in`.

### Task 5: Ajustes, el primer dato sincronizado

**Files:** Create: `src/lib/dates.ts`, `src/lib/settings/repository.ts`, `src/components/SettingsForm.tsx`, `src/components/BottomNav.tsx`, `src/app/(app)/ajustes/page.tsx`. Test: `src/lib/dates.test.ts`, `e2e/settings.spec.ts`

**Interfaces:**
- Consumes: `getSupabase`, `useUser`, `ThemeToggle`.
- Produces: `todayInMadrid(now?: Date): string` (`YYYY-MM-DD`); `type Settings = { routineStart: string | null; runStart: string | null }`; `interface SettingsRepository { load(userId: string): Promise<Settings>; save(userId: string, settings: Settings): Promise<void> }`; `createSupabaseSettingsRepository(client): SettingsRepository`.

- [ ] **Step 1:** Pruebas que fallan:

```ts
expect(todayInMadrid(new Date('2026-12-22T23:30:00Z'))).toBe('2026-12-23')
expect(todayInMadrid(new Date('2026-07-01T22:30:00Z'))).toBe('2026-07-02')
expect(todayInMadrid(new Date('2026-07-01T21:30:00Z'))).toBe('2026-07-01')
```

- [ ] **Step 2:** Implementar con `Intl.DateTimeFormat` y zona `Europe/Madrid`.
- [ ] **Step 3:** Pruebas Playwright que fallan: la fecha guardada en una sesión aparece en otra; el segundo usuario no la ve; un doble clic en "Guardar" envía una petición; sin red se ve "No se ha guardado. Comprueba la conexión." y el valor escrito se conserva.
- [ ] **Step 4:** Implementar el repositorio (upsert con `id = user_id`), el formulario con inicio de rutina y de carrera, tema y "Cerrar sesión", y la navegación inferior con Hoy y Ajustes.
- [ ] **Step 5:** Todas las pruebas pasan. Commit `feat: add settings screen`.

### Task 6: Cabeceras e integración continua

**Files:** Modify: `next.config.ts`. Create: `src/lib/security-headers.ts`, `.github/workflows/ci.yml`. Test: `src/lib/security-headers.test.ts`, `e2e/headers.spec.ts`

**Interfaces:** Produces: `securityHeaders(supabaseUrl: string | null, isDev: boolean): { key: string; value: string }[]`.

- [ ] **Step 1:** Pruebas que fallan: `connect-src` contiene solo `'self'` y el origen de Supabase, y solo `'self'` si es `null`; `frame-ancestors 'none'`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`; `'unsafe-eval'` solo con `isDev`; `nosniff` y `Referrer-Policy: strict-origin-when-cross-origin`.
- [ ] **Step 2:** Implementar y aplicar a todas las rutas. La prueba e2e recorre login, Hoy y Ajustes sin errores de CSP en la consola.
- [ ] **Step 3:** CI con tres trabajos en paralelo: `lint`, `typecheck`, `test` y `build`; base de datos con `supabase test db`; Playwright con Supabase local. `permissions: contents: read` y acciones fijadas por SHA.
- [ ] **Step 4:** Commit `feat: add security headers and CI`.

### Task 7: Publicación

Los pasos marcados con **(tú)** los hace el dueño; el resto, quien implementa, pidiendo permiso antes de publicar.

- [ ] **Step 1:** Revisar todo el historial antes de publicar: sin correos personales, nombres, rutas locales, claves ni archivos `.env`.
- [ ] **Step 2:** Con un sí expreso, crear el repositorio público `appgym` y subir `main`. Activar análisis de secretos y bloqueo de subidas con secretos. CI en verde.
- [ ] **Step 3 (tú):** Crear el proyecto de Supabase en una región de la UE y guardar la contraseña de la base de datos en un gestor.
- [ ] **Step 4 (tú):** En una terminal propia, `npx supabase login` y `npx supabase link`. Después se ejecutan `npx supabase db push --dry-run` y, tras revisarlo, `npx supabase db push`.
- [ ] **Step 5 (tú):** En Supabase, desactivar el registro de usuarios nuevos y crear la cuenta propia con una contraseña larga y única.
- [ ] **Step 6:** Comprobar que `GET /auth/v1/settings` devuelve `disable_signup: true` y que el asesor de seguridad no muestra avisos sin explicar.
- [ ] **Step 7 (tú):** Importar el repositorio en Vercel (plan Hobby) y añadir las dos variables públicas solo en Production.
- [ ] **Step 8:** Verificar la URL publicada: cabeceras, manifest, iconos y acceso denegado sin sesión.

### Task 8: Prueba en el iPhone y cierre

- [ ] **Step 1 (tú):** Lista de comprobación:
  1. En Safari, abrir la URL, Compartir, "Añadir a pantalla de inicio".
  2. Abrir desde el icono: sin barra de Safari y sin contenido bajo la isla dinámica.
  3. Entrar con el gestor de contraseñas. Cerrar la app del todo y abrirla: sigue dentro.
  4. Poner el inicio de rutina y verlo en el PC.
  5. Cambiar entre claro y oscuro; los botones se alcanzan con el pulgar.
- [ ] **Step 2:** Corregir lo que falle, con una prueba cuando sea reproducible.
- [ ] **Step 3:** Resumen: qué se ha hecho, cómo probarlo, decisiones y conceptos nuevos (componentes de cliente y servidor, `async`/`await`, RLS) con ejemplos del propio código. **Parar hasta tener confirmación para la fase 3.**
