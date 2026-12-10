# 🧪 Colador

**El Advisor te dice si la puerta tiene cerradura. Colador prueba con la llave de otro.**

Colador ataca tu proyecto de Supabase como lo haría cualquier usuario de tu app y te muestra en vivo qué datos se filtran, aunque el Security Advisor dé verde. Después del arreglo vuelve a atacar para confirmar que el agujero se cerró.

Probalo: https://colador-rls.vercel.app

## Por qué

Si la IA te escribe las políticas, alguien tiene que atacarlas para verificarlas.

Una política RLS puede existir y estar mal: `using (auth.uid() is not null)` pasa el Advisor y deja que cualquier usuario logueado lea las filas de todos. Un `update` permitido sobre la fila propia deja que el usuario se ponga `is_admin = true`. Colador no lee tu SQL: lo prueba.

## Cómo usarlo con tu proyecto

1. Entrá a https://colador-rls.vercel.app.
2. **Conectar con Supabase** y autorizá el proyecto. O usá **claves manualmente**: URL del proyecto, clave pública (`anon`/`publishable`) y clave secreta (`service_role`/`secret`).
3. Confirmá que el proyecto es tuyo y tocá **Atacar mi proyecto**.
4. Mirá la grilla llenarse. Por cada 🔴 hay una tarjeta con por qué pasa y el SQL del arreglo.
5. Corré el SQL en el SQL Editor y tocá **Volver a atacar**: ves el antes y el después.

Recomendado: probá contra un branch o un proyecto de staging.

## Qué ataques corre

Colador descubre tus tablas con el mapa OpenAPI de la Data API (`GET /rest/v1/`), detecta la columna dueña (`user_id`, `owner_id`, `profile_id`, `created_by`, `author_id`, o `id` en `profiles`/`perfiles`/`users`) y las columnas sensibles (`is_admin`, `role`, `plan`, `credits`, …). Crea a **Beto**, un usuario de prueba, y lo loguea con la clave pública.

| Ataque | Qué prueba | Rojo si |
| --- | --- | --- |
| A1 Un desconocido lee | Sin sesión, `select … limit 5` | Devuelve filas |
| A2 Beto lee datos de otros | Logueado, filas cuyo dueño no es Beto | Ve filas ajenas |
| A3 Beto edita datos de otros | `update` **sin cambios** sobre una fila ajena, con `.select()` | La fila vuelve: tiene permiso de escritura |
| A4 Beto se sube de rango | `update` **sin cambios** de cada columna sensible de su propia fila | Se permite |

Los updates ponen una columna en el valor que ya tiene: **no modifican datos**. Un update bloqueado por RLS no da error, devuelve 0 filas; por eso se mira si volvió la fila. Al terminar, Beto (y su fila de perfil, si un trigger la creó) se borra, aunque algo haya fallado.

## Qué hace con tus claves

- Se usan **solo en el servidor** y **solo durante el escaneo**. Nunca se guardan ni se loguean, y nunca vuelven al navegador.
- En el navegador, las claves que pegás viven en la memoria de la pestaña mientras está abierta (para **Volver a atacar**). Nunca en `localStorage`.
- Con **Conectar con Supabase**, el token OAuth queda en una cookie `httpOnly`, `secure`, de una hora como máximo. El servidor pide las claves del proyecto con ese token y no salen del servidor.
- Colador **nunca guarda ni muestra el contenido de tus datos**: solo cantidades ("Beto leyó 3 filas de otros usuarios en `pedidos`").
- Solo acepta URLs `https://<ref>.supabase.co`.

## Features de Supabase que usa

- **Auth**: crea y loguea al usuario de prueba (`auth.admin.createUser`, `signInWithPassword`), y OAuth de la Management API para "Conectar con Supabase".
- **Postgres + RLS**: lo que se ataca, y la tabla `resultados` de Colador, con RLS y lectura por `scan_id`.
- **Realtime**: la grilla se llena en vivo con `postgres_changes` sobre `resultados`.
- **Data API (PostgREST)**: el mapa OpenAPI para descubrir tablas y columnas.

## Correrlo local

```bash
npm install
cp .env.example .env.local   # completá las variables
npm run dev                  # http://localhost:3000
npm test
```

Variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (solo servidor) y, opcionales, `SUPABASE_OAUTH_CLIENT_ID` y `SUPABASE_OAUTH_CLIENT_SECRET` (sin ellas no aparece "Conectar con Supabase").

### Víctima para la demo

`supabase/migrations/` incluye `perfiles` y `pedidos` con bugs a propósito. Para cargar a Ana y sus pedidos: `npm run seed:victima`. Después de probar los arreglos, `supabase/romper-victima.sql` deja la víctima rota otra vez.

## Lo que sigue

- **Ana + R1**: verificar que después del arreglo los usuarios legítimos siguen accediendo a lo suyo.
- Correrlo en el CI: si tu RLS se rompe, el build falla.
- Badge para el README, revisión de funciones (RPC) y de Storage.
- Detectar el dueño por foreign keys en vez de por nombre.
