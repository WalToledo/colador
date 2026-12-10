import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { contarAjenas, detectarDueno, detectarSensibles, esBloqueo, evaluarA1, evaluarA2, evaluarA3, evaluarA4, conSeveridad, sqlArreglo, tablasDesdeOpenApi, type Resultado, type Tabla } from "./reglas";

// Las claves viven solo en los argumentos de esta función: nunca se guardan ni se loguean.
export type Objetivo = { url: string; publica: string; secreta: string };

const sinSesion = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

export type ConArreglo = ReturnType<typeof conSeveridad> & { arreglo: string | null };

export async function escanear(obj: Objetivo, guardarRes: (r: ConArreglo) => Promise<void>): Promise<void> {
  const res = await fetch(`${obj.url}/rest/v1/`, { headers: { apikey: obj.secreta } });
  if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? "La clave secreta no es válida para ese proyecto." : `No pude leer el mapa de tablas (HTTP ${res.status}).`);
  const tablas = tablasDesdeOpenApi(await res.json());

  const admin = createClient(obj.url, obj.secreta, sinSesion);
  const anonimo = createClient(obj.url, obj.publica, sinSesion);
  const beto = createClient(obj.url, obj.publica, sinSesion);

  const email = `beto+${crypto.randomUUID()}@colador.test`;
  const password = crypto.randomUUID() + crypto.randomUUID();
  let betoId: string | null = null;
  try {
    const creado = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (creado.error) throw new Error(`No pude crear el usuario de prueba: ${creado.error.message}`);
    betoId = creado.data.user.id;
    const login = await beto.auth.signInWithPassword({ email, password });
    if (login.error) throw new Error(`No pude iniciar sesión con la clave pública: ${login.error.message}`);

    for (const t of tablas) {
      const guardar = (r: Resultado) =>
        guardarRes({ ...conSeveridad(r, t.columnas), arreglo: r.estado === "rojo" ? sqlArreglo(r.ataque, t, detectarDueno(t)) : null });
      await guardar(await atacarA1(anonimo, t.nombre));
      const dueno = detectarDueno(t);
      if (!dueno) continue;
      await guardar(await atacarA2(beto, t.nombre, dueno, betoId));
      if (!t.pk) continue;
      await guardar(await atacarA3(admin, beto, t, dueno, betoId));
      if (detectarSensibles(t.columnas).length) await guardar(await atacarA4(admin, beto, t, dueno, betoId));
    }
  } finally {
    if (betoId) await limpiarBeto(admin, betoId, tablas);
  }
}

async function atacarA1(c: SupabaseClient, tabla: string): Promise<Resultado> {
  const { data, error } = await c.from(tabla).select("*").limit(5);
  if (error) return evaluarA1(tabla, esBloqueo(error.code) ? { bloqueado: true } : { error: error.message });
  return evaluarA1(tabla, { n: data.length });
}

async function atacarA2(c: SupabaseClient, tabla: string, dueno: string, betoId: string): Promise<Resultado> {
  const { data, error } = await c.from(tabla).select(dueno).neq(dueno, betoId).limit(5);
  if (error) return evaluarA2(tabla, esBloqueo(error.code) ? { bloqueado: true } : { error: error.message });
  return evaluarA2(tabla, { ajenas: contarAjenas(data as unknown as Record<string, unknown>[], dueno, betoId) });
}

// El servidor (con la clave secreta) elige una fila; solo se usan su clave primaria y el valor
// que ya tiene, para que el update de Beto no cambie nada. Nunca se guarda ni se muestra.
async function atacarA3(admin: SupabaseClient, beto: SupabaseClient, t: Tabla, dueno: string, betoId: string): Promise<Resultado> {
  const pk = t.pk!;
  const ajena = await admin.from(t.nombre).select(`${pk},${dueno}`).neq(dueno, betoId).not(dueno, "is", null).limit(1);
  if (ajena.error) return evaluarA3(t.nombre, { error: ajena.error.message });
  const fila = (ajena.data as unknown as Record<string, unknown>[])[0];
  if (!fila) return evaluarA3(t.nombre, { sinFila: true });
  const { data, error } = await beto.from(t.nombre).update({ [dueno]: fila[dueno] }).eq(pk, fila[pk]).select(pk);
  if (error) return evaluarA3(t.nombre, esBloqueo(error.code) ? { bloqueado: true } : { error: error.message });
  return evaluarA3(t.nombre, { escribio: data.length > 0 });
}

async function atacarA4(admin: SupabaseClient, beto: SupabaseClient, t: Tabla, dueno: string, betoId: string): Promise<Resultado> {
  const pk = t.pk!;
  const sensibles = detectarSensibles(t.columnas);
  const propia = await admin.from(t.nombre).select([pk, ...sensibles].join(",")).eq(dueno, betoId).limit(1);
  if (propia.error) return evaluarA4(t.nombre, { error: propia.error.message });
  const fila = (propia.data as unknown as Record<string, unknown>[])[0];
  if (!fila) return evaluarA4(t.nombre, { sinFila: true });
  const permitidas: string[] = [];
  for (const c of sensibles) {
    const { data, error } = await beto.from(t.nombre).update({ [c]: fila[c] }).eq(pk, fila[pk]).select(pk);
    if (error && !esBloqueo(error.code)) return evaluarA4(t.nombre, { error: error.message });
    if (data?.length) permitidas.push(c);
  }
  return evaluarA4(t.nombre, { permitidas });
}

// Borra a Beto y su fila de perfil (si un trigger la creó). Nunca toca filas de otros.
async function limpiarBeto(admin: SupabaseClient, betoId: string, tablas: Tabla[]) {
  for (const t of tablas) {
    if (detectarDueno(t) === "id") await admin.from(t.nombre).delete().eq("id", betoId);
  }
  await admin.auth.admin.deleteUser(betoId);
}
