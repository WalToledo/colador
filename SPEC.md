# Colador — spec

## Qué es

**Colador es un servicio para cualquier app hecha con Supabase.** Pegás la URL y las claves de **tu** proyecto, Colador descubre tus tablas solo, crea un usuario de prueba y **ataca tu proyecto como lo haría cualquier usuario de tu app**. Te muestra en vivo qué datos se filtran, aunque el Security Advisor dé verde. Después del arreglo, vuelve a atacar para verificar que el hueco se cerró.

## Stack

- Next.js (App Router, TypeScript, Tailwind) en Vercel.
- **Proyecto de Colador** (Supabase): tabla `resultados` + Realtime. Variables de entorno de Colador: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` (solo servidor).
- **Proyecto a escanear:** el que el usuario pegue en el formulario. Para la demo, una **víctima** armada con bugs a propósito. Puede ser el mismo proyecto de Colador (sus tablas víctima) para no pelear con el límite del plan Free.
- Features de Supabase: **Auth** (usuario de prueba), **Postgres + RLS**, **Realtime** (la grilla).

## Formulario de escaneo

- Campos: **URL del proyecto**, **clave pública** (`anon`/`publishable`) y **clave secreta** (`service_role`/`secret`).
- Texto al lado: "La clave secreta es la prueba de que el proyecto es tuyo. Se usa solo durante el escaneo y no se guarda. Recomendado: probá contra un branch o un proyecto de staging."
- Checkbox obligatorio: "Confirmo que este proyecto es mío o tengo permiso para probarlo".

## Descubrimiento (sin Management API)

- `GET {url}/rest/v1/` con la clave secreta → mapa OpenAPI de la Data API (tablas expuestas y sus columnas). Desde feb/2026 la clave pública ya no recibe ese mapa; la secreta sí. **Confirmar el formato en la doc.**
- Por cada tabla, detectar la **columna dueña** por nombre: `user_id`, `owner_id`, `profile_id`, `created_by`, `author_id`. Si la tabla se llama `profiles`/`perfiles`/`users` y tiene `id`, el dueño es `id`.
  `// shortcut: detección por nombre; mejorar leyendo las foreign keys cuando haya tiempo.`
- Detectar **columnas sensibles** por nombre: `is_admin`, `admin`, `role`, `rol`, `plan`, `payment_status`, `paid`, `credits`, `balance`, `verified`.
- Tablas sin columna dueña: solo se prueba A1.

## Motor de ataques (API route `POST /api/escanear`, en el servidor)

1. Crear `scan_id`.
2. Con la clave secreta: crear **Beto**, un usuario de prueba (`auth.admin.createUser`, email confirmado, password random). Loguearlo con un **cliente de clave pública** (`signInWithPassword`).
3. Por cada tabla, correr los ataques y **guardar cada resultado en `resultados` apenas termina**. **Nunca guardar ni mostrar el contenido de los datos, solo cantidades.**
   - **A1 · Un desconocido lee** (cliente público sin sesión, `limit 5`): rojo si devuelve filas. *Si la tabla puede ser pública a propósito, el detalle lo dice: "¿Es pública a propósito?".*
   - **A2 · Beto lee datos de otros** (`limit 5`): rojo si ve filas cuya columna dueña no es Beto.
   - **A3 · Beto edita datos de otros**: Beto hace un update **sin cambios** (pone una columna en el mismo valor que ya tiene) sobre una fila ajena, con `.select()`. Rojo si devuelve la fila: tiene permiso de escritura. **No modifica datos.**
   - **A4 · Beto se sube de rango**: si Beto tiene fila propia (por ejemplo, un perfil creado por trigger), update **sin cambios** de cada columna sensible. Rojo si se permite. Si no tiene fila propia, se informa "no se pudo probar".
   - Un `update` bloqueado por RLS **no da error**: devuelve 0 filas. Por eso se usa `.select()` y se mira si volvió la fila.
4. Limpiar: borrar a Beto (y su fila de perfil si se creó), aunque algo haya fallado (`finally`).
5. Devolver el `scan_id`.

**Tests:** la detección de dueño y sensibles, y la lógica que decide rojo o verde, van en funciones puras con tests unitarios.

## Tabla de Colador

- `resultados(id bigint identity pk, scan_id uuid, tabla text, ataque text, estado text check (estado in ('rojo','verde','gris')), detalle text, created_at timestamptz default now())`. `gris` = no se pudo probar.
- RLS activado. SELECT para `anon` y `authenticated` **filtrando por `scan_id`** (quien no conoce el `scan_id`, que es un uuid, no ve nada útil). Los inserts solo desde el servidor con la clave secreta.
- GRANT explícito de select (desde el 30/10/2026 hace falta).
- Agregar la tabla a la publicación `supabase_realtime`.

## Víctima para la demo (migración SQL, en el proyecto de Colador o en otro)

- `perfiles(id uuid pk references auth.users, nombre text, is_admin boolean default false)` + **trigger que crea el perfil al registrarse** (así Beto tiene fila propia). RLS: select y update `using ((select auth.uid()) = id)`. **Bug:** sin permisos por columna → Beto puede tocar `is_admin`.
- `pedidos(id bigint identity pk, user_id uuid references auth.users, monto int, payment_status text default 'pendiente')`. RLS: select `using (auth.uid() is not null)` → **Bug:** cualquiera logueado ve todo. Update `using ((select auth.uid()) = user_id)`.
- Cargar 2 o 3 pedidos de una usuaria "Ana": **lo hace el agente con un script** (`scripts/seed-victima.ts`, con la clave secreta: `auth.admin.createUser` + insert de pedidos). Idempotente: si Ana ya existe, no la duplica.
- GRANTs explícitos para `authenticated` en las dos tablas.

## Pantalla

- Título + la frase: "El Advisor te dice si la puerta tiene cerradura. Colador prueba con la llave de otro."
- Formulario de escaneo → botón grande **"Atacar mi proyecto"**.
- **Puntaje grande:** "3 de 7 pruebas en rojo".
- **Grilla** tabla × ataque que **se llena en vivo** por Realtime (🔴/✅/⚪), con el detalle en criollo: "Beto leyó 3 filas de otros usuarios en `pedidos`".
- Por cada rojo, una tarjeta con **"Por qué pasa"** y **el SQL del arreglo** (plantilla con el nombre de la tabla y la columna):
  - A1/A2: `alter policy ... using ((select auth.uid()) = <columna_dueña>)` (o crear la política si no hay).
  - A3: igual que A2, para `update`.
  - A4: `revoke update on <tabla> from authenticated;` + `grant update (<columnas no sensibles>) on <tabla> to authenticated;`
- Botón **"Volver a atacar"** → nuevo scan con las mismas claves (siguen en memoria del navegador solo mientras la pestaña esté abierta; **nunca** en localStorage), y se muestra el antes/después.

## Checkpoints

- **CP1 (min 10):** repo **público** nuevo + Next.js + deploy en Vercel con variables de entorno + migración de `resultados` y de la víctima aplicadas. Desde ya: `<title>` "Colador — atacá tu Supabase como otro usuario", meta description con la frase del Advisor y un favicon 🧪/🫖 (la plataforma toma título, descripción e ícono de la página). **Ojo CLI v3 (desde nov/2026):** trabaja en local por defecto y pide confirmación antes de tocar el proyecto en la nube; si `supabase` se queda esperando un "sí", consultar en la doc el flag para confirmar sin preguntar, o pegar el SQL de la migración directo en el SQL Editor del dashboard. Los proyectos nuevos usan `config.jsonc`, no `config.toml`.
- **CP2+CP3 juntos = ENTREGA (min ~30–35, lo antes posible):** descubrimiento de tablas + A1 y A2 contra la víctima + formulario + grilla + puntaje, **deployado en Vercel y usable**. Lo mínimo indispensable: si Realtime traba, entregar con la grilla mostrando los resultados al terminar el escaneo y sumar Realtime después. Avisar "CHECKPOINT ENTREGA listo" con la URL de producción → **el usuario hace SUBMIT YA**. Seguís deployando: la URL es la misma.
- **CP4 (min 60):** A3 y A4 (updates sin cambios).
- **CP5 (min 72):** tarjetas con el SQL del arreglo + "Volver a atacar". Ciclo completo: rojo → corro el SQL en el SQL Editor → verde. **Después, dejar la víctima rota otra vez para la demo:** guardar en el repo `supabase/romper-victima.sql`, que vuelve a poner las políticas con bugs y devuelve los permisos de update completos (`grant update on perfiles to authenticated`). Correrlo y verificar que el ataque vuelve a dar rojo. Repetirlo antes de cada demo.
- **CP6 (min 80):** pulido + README: qué es, cómo usarlo con tu proyecto, qué hace con tus claves, las features de Supabase que usa y el pitch (incluir la frase: "Si la IA te escribe las políticas, alguien tiene que atacarlas para verificarlas").
- **Submit en el CHECKPOINT ENTREGA (min ~30–35). NUNCA borrar y re-subir: la entrada nueva arranca con 0 votos.** Límite duro: min 90.

## Modo piloto automático (después de la entrega)

Después de la entrega el usuario se va a conseguir votos. El agente sigue **solo, sin esperar respuestas**, hasta que le digan "pará":
- Orden: Realtime en la grilla (si quedó afuera), CP4, CP5 (con `romper-victima.sql`), CP6, y después los extras: severidad, log en vivo, IA. **El login con Supabase (extra 0) se saltea** salvo que el usuario avise que registró la OAuth App.
- **Antes de CADA push:** `npm run build` y los tests tienen que pasar. Si fallan, no se pushea: se arregla o se descarta el cambio. Producción la está mirando gente que vota: **nunca puede quedar rota**.
- **Después de cada deploy:** abrir la URL de producción y verificar que carga y que un escaneo contra la víctima funciona. Si se rompió, revertir el último commit de inmediato.
- Si algo traba más de 10 minutos, descartarlo y pasar al siguiente.
- No hacer preguntas. Avisos cortos de "CHECKPOINT N listo" sí, pero sin frenar.
- Al terminar o al recibir "pará": dejar la víctima **ROTA** (correr `romper-victima.sql`) y escribir un resumen corto de qué quedó hecho. **Nada de pushes después del minuto 90.**

## Extras OPCIONALES (secundarios: solo si el núcleo ya está terminado)

> ⚠️ **Prioridad:** todo lo de arriba (CP1 a CP6) es más importante que cualquier extra. **No se arranca ningún extra hasta que CP5 esté listo y deployado.** Si se rompe algo del núcleo, se dejan los extras y se arregla el núcleo. Un Colador sin extras que funciona gana; uno con extras a medias, no.
>
> Orden si hay tiempo: 0 (login con Supabase), 2 (severidad), 1 (log en vivo) y último 3 (IA, el primero que se corta).

0. **"Conectar con Supabase" (OAuth) (~25–30 min + 5 de registro):** forma principal de usar Colador; el formulario de claves queda como plan B.
   - **Registro (lo hace el usuario a mano, en el evento):** Dashboard → organización → Settings → OAuth Apps → "Publish OAuth app". Nombre "Colador". Redirect URIs **exactas** (sin comodines): `http://localhost:3000/api/auth/supabase/callback` y `https://<url-de-vercel>/api/auth/supabase/callback`. Scopes mínimos: **Projects read** y **Secrets read**. `client_id` y `client_secret` → variables de entorno `SUPABASE_OAUTH_CLIENT_ID` y `SUPABASE_OAUTH_CLIENT_SECRET` (solo servidor).
   - **Prueba antes de escribir código (2 min):** abrir `https://api.supabase.com/v1/oauth/authorize?response_type=code&client_id=<id>&redirect_uri=<callback>`. Si aparece la pantalla de autorización, seguir. Si no, **descartar este extra** y pasar al siguiente.
   - `GET /api/auth/supabase/login`: genera PKCE (verifier + challenge S256) y `state`, los guarda en cookie httpOnly y redirige a `https://api.supabase.com/v1/oauth/authorize` con `code_challenge_method=S256`.
   - `GET /api/auth/supabase/callback`: valida `state`, hace `POST https://api.supabase.com/v1/oauth/token` (Basic auth con client_id:client_secret; `grant_type=authorization_code`, `code`, `redirect_uri`, `code_verifier`). Guarda el access token en cookie **httpOnly, secure**, corta duración. **Nunca** llega al JavaScript del navegador.
   - Selector de proyecto: `GET https://api.supabase.com/v1/projects` con el token (solo devuelve los proyectos que el usuario autorizó).
   - Al atacar: el servidor pide las claves con `GET /v1/projects/{ref}/api-keys?reveal=true`, arma la URL `https://{ref}.supabase.co` y corre **el mismo motor**. Las claves no salen del servidor.
   - Pantalla: botón grande "Conectar con Supabase" y, abajo, el link chico "usar claves manualmente" (formulario de siempre).
   - **Sin verificar:** si la OAuth App se puede usar sin revisión de Supabase, y si `reveal=true` devuelve la clave secreta completa con token OAuth. Si cualquiera falla, se corta y queda el plan B.

1. **Log de ataque en vivo (~10 min):** al lado de la grilla, una "terminal" que va escribiendo cada intento a medida que pasa: `Beto intenta leer pedidos… ⚠️ consiguió 3 filas de otros usuarios` / `✅ bloqueado`. Sale de la misma tabla `resultados` por Realtime (agregar una fila "intento" antes de cada ataque, o mostrar cada resultado como línea). Estética de terminal, con autoscroll.
2. **Severidad y datos personales (~5 min):** si una tabla filtrada (A1/A2) tiene columnas con nombres de datos personales (`email`, `mail`, `telefono`, `phone`, `dni`, `documento`, `direccion`, `address`, `nombre`, `name`, `birth`, `nacimiento`), el hallazgo pasa a **CRÍTICO** y el detalle lo dice: "Beto leyó 3 filas con **emails** de otros usuarios". Se detecta **por el nombre de la columna**, nunca leyendo los valores. Agregar columna `severidad text` a `resultados` (`critico`, `alto`, `medio`). El puntaje muestra cuántos críticos hay. Función pura con test.
3. **IA que explica y arma el arreglo (~15 min):** Edge Function `explicar-hallazgo` con Gemini (key como secret de la función; principal Gemini 3.5 Flash Lite, backup 3.1 Flash Lite si el principal falla). Recibe tabla, ataque, columnas y la política actual (si se puede leer), **nunca datos**. Devuelve en JSON: explicación en criollo (2–3 líneas) + SQL del arreglo. **Una llamada por hallazgo rojo**, no por request. Si falla, se muestra la plantilla fija de SQL. Es el primer extra que se corta.

## Para más adelante (no hoy; sirve para el pitch como "lo que sigue")

- **Ana + R1:** verificar que después del arreglo los usuarios legítimos siguen accediendo a lo suyo.
- Correrlo en el CI: si tu RLS se rompe, el build falla.
- Badge para el README, revisión de funciones (RPC) y de Storage.
- Detectar el dueño por foreign keys en vez de por nombre.

## Nunca se corta

El descubrimiento de tablas, A2, la grilla en vivo y el re-ataque. Eso ES el proyecto.

---
