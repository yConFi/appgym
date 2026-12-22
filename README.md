# appgym

App web privada para registrar el entrenamiento (pesas, carrera y hábitos), pensada para una sola persona y para instalarse en el móvil. Está hecha con Next.js y Supabase, y sirve también como proyecto de portfolio orientado a la seguridad.

Estado: fase 2. Por ahora solo existen el inicio de sesión privado y los ajustes (fechas de inicio y tema). El registro de entrenamientos, el uso sin conexión y una demo pública todavía no están hechos.

## Cómo protege los datos

- El registro de usuarios está desactivado y las cuentas se crean a mano. `supabase/config.toml` lo desactiva en el Supabase local, donde una prueba comprueba que el servidor lo rechaza; en el proyecto alojado se desactiva a mano en el panel.
- Todas las tablas tienen Row Level Security (RLS). Las pruebas de base de datos comprueban que un usuario no puede leer los datos de otro y que ninguna tabla de `public` queda sin RLS.
- El código de la app solo usa la clave publicable de Supabase. La compilación se detiene si en su lugar se pone otra cosa que no sea una clave publicable (`sb_publishable_…`), como una clave secreta, o si la URL de Supabase está mal escrita o usa `http` fuera del equipo local.
- Todas las respuestas llevan una Content Security Policy que, entre otras cosas, solo permite conexiones a la propia app y a Supabase.
- `script-src` todavía permite `'unsafe-inline'`: Next.js inserta scripts en línea en cada página, igual que el script que aplica el tema. La alternativa con nonces obligaría a generar cada página en el servidor en cada petición.

## Ponerla en marcha en Windows

Requisitos: Node 24 y Docker Desktop abierto. Los comandos son de PowerShell y se ejecutan en la carpeta del proyecto.

1. Instalar las dependencias:

   ```powershell
   npm ci
   ```

2. Arrancar Supabase en local (la primera vez descarga las imágenes de Docker):

   ```powershell
   npx supabase start
   ```

3. Crear `.env.local` con las dos variables que se listan en `.env.example`, tomadas del Supabase local. Este comando sobrescribe el archivo si ya existe:

   ```powershell
   $status = npx supabase status -o json | ConvertFrom-Json
   @(
     "NEXT_PUBLIC_SUPABASE_URL=$($status.API_URL)"
     "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$($status.PUBLISHABLE_KEY)"
   ) | Set-Content -Encoding ascii .env.local
   ```

4. Crear los usuarios locales. Como el registro está desactivado, se usan los usuarios de prueba:

   ```powershell
   node scripts/create-local-users.mjs
   ```

   El correo y la contraseña para entrar quedan en `.env.test.local`, en `TEST_USER_EMAIL` y `TEST_USER_PASSWORD`. Cada vez que se ejecuta este script (también con `npm run e2e`) las contraseñas cambian.

5. Arrancar la app y abrir <http://localhost:3000>:

   ```powershell
   npm run dev
   ```

## Pruebas

| Qué | Comando | Necesita |
|---|---|---|
| Unitarias | `npm test` | |
| Base de datos (RLS) | `npm run test:db` | Supabase local en marcha |
| De extremo a extremo | `npm run e2e` | Supabase local en marcha y los navegadores de Playwright |
| Lint | `npm run lint` | |
| Tipos | `npm run typecheck` | |

Los navegadores de Playwright se instalan una vez:

```powershell
npx playwright install chromium webkit
```

Las pruebas de extremo a extremo compilan la app y la sirven en el puerto 3100. El servidor local de Supabase limita los inicios de sesión, así que conviene esperar unos minutos entre dos ejecuciones seguidas.

## Documentación

- [Diseño](docs/superpowers/specs/2026-12-22-training-pwa-design.md)
- [Plan de la fase 2](docs/superpowers/plans/2026-12-22-phase-2-foundation.md)
