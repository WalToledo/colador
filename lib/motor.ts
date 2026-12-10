import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { contarAjenas, detectarDueno, esBloqueo, evaluarA1, evaluarA2, tablasDesdeOpenApi, type Resultado } from "./reglas";

// Las claves viven solo en los argumentos de esta función: nunca se guardan ni se loguean.
export type Objetivo = { url: string; publica: string; secreta: string };

const sinSesion = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

export async function escanear(obj: Objetivo, guardar: (r: Resultado) => Promise<void>): Promise<void> {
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
      await guardar(await atacarA1(anonimo, t.nombre));
      const dueno = detectarDueno(t);
      if (dueno) await guardar(await atacarA2(beto, t.nombre, dueno, betoId));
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

// Borra a Beto y su fila de perfil (si un trigger la creó). Nunca toca filas de otros.
async function limpiarBeto(admin: SupabaseClient, betoId: string, tablas: { nombre: string; columnas: string[] }[]) {
  for (const t of tablas) {
    if (detectarDueno(t) === "id") await admin.from(t.nombre).delete().eq("id", betoId);
  }
  await admin.auth.admin.deleteUser(betoId);
}
