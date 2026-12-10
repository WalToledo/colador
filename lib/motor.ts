import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { contarAjenas, detectarDueno, detectarSensibles, esBloqueo, evaluarA1, evaluarA2, evaluarA3, evaluarA4, conSeveridad, sqlArreglo, tablasDesdeOpenApi, type Resultado, type Tabla } from "./reglas";

// Las claves viven solo en los argumentos de esta función: nunca se guardan ni se loguean.
export type Objetivo = { url: string; publica: string; secreta: string };

// Nunca se guarda el texto del error de la base (podría traer datos): solo su código.
const falla = (e: { code?: string }) => `error ${e.code || "desconocido"}`;

const sinSesion = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };

export type ConArreglo = ReturnType<typeof conSeveridad> & { arreglo: string | null };

// `intento` avisa qué ataque está por correr (para el log en vivo). No lleva datos.
export async function escanear(
  obj: Objetivo,
  guardarRes: (r: ConArreglo) => Promise<void>,
  intento: (tabla: string, ataque: Resultado["ataque"]) => Promise<void> = async () => {},
): Promise<void> {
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
      await intento(t.nombre, "A1");
      await guardar(await atacarA1(anonimo, t.nombre));
      const dueno = detectarDueno(t);
      if (!dueno) continue;
      await intento(t.nombre, "A2");
      await guardar(await atacarA2(beto, t.nombre, dueno, betoId));
      if (!t.pk) continue;
      await intento(t.nombre, "A3");
      await guardar(await atacarA3(admin, beto, t, dueno, betoId));
      if (!detectarSensibles(t.columnas).length) continue;
      await intento(t.nombre, "A4");
      await guardar(await atacarA4(admin, beto, t, dueno, betoId));
    }
  } finally {
    if (betoId) await limpiarBeto(admin, betoId, email, tablas);
  }
}

async function atacarA1(c: SupabaseClient, tabla: string): Promise<Resultado> {
  const { data, error } = await c.from(tabla).select("*").limit(5);
  if (error) return evaluarA1(tabla, esBloqueo(error.code) ? { bloqueado: true } : { error: falla(error) });
  return evaluarA1(tabla, { n: data.length });
}

async function atacarA2(c: SupabaseClient, tabla: string, dueno: string, betoId: string): Promise<Resultado> {
  const { data, error } = await c.from(tabla).select(dueno).neq(dueno, betoId).limit(5);
  if (error) return evaluarA2(tabla, esBloqueo(error.code) ? { bloqueado: true } : { error: falla(error) });
  return evaluarA2(tabla, { ajenas: contarAjenas(data as unknown as Record<string, unknown>[], dueno, betoId) });
}

// El servidor (con la clave secreta) elige una fila; solo se usan su clave primaria y el valor
// que ya tiene, para que el update de Beto no cambie nada. Nunca se guarda ni se muestra.
async function atacarA3(admin: SupabaseClient, beto: SupabaseClient, t: Tabla, dueno: string, betoId: string): Promise<Resultado> {
  const pk = t.pk!;
  const ajena = await admin.from(t.nombre).select(`${pk},${dueno}`).neq(dueno, betoId).not(dueno, "is", null).limit(1);
  if (ajena.error) return evaluarA3(t.nombre, { error: falla(ajena.error) });
  const fila = (ajena.data as unknown as Record<string, unknown>[])[0];
  if (!fila) return evaluarA3(t.nombre, { sinFila: true });
  const { data, error } = await beto.from(t.nombre).update({ [dueno]: fila[dueno] })
    .eq(pk, fila[pk])
    .eq(dueno, fila[dueno] as string) // aunque la pk matchee otra fila, solo toca filas que ya tienen ese valor
    .select(pk);
  if (error) return evaluarA3(t.nombre, esBloqueo(error.code) ? { bloqueado: true } : { error: falla(error) });
  return evaluarA3(t.nombre, { escribio: data.length > 0 });
}

async function atacarA4(admin: SupabaseClient, beto: SupabaseClient, t: Tabla, dueno: string, betoId: string): Promise<Resultado> {
  const pk = t.pk!;
  const sensibles = detectarSensibles(t.columnas);
  const propia = await admin.from(t.nombre).select([pk, ...sensibles].join(",")).eq(dueno, betoId).limit(1);
  if (propia.error) return evaluarA4(t.nombre, { error: falla(propia.error) });
  const fila = (propia.data as unknown as Record<string, unknown>[])[0];
  if (!fila) return evaluarA4(t.nombre, { sinFila: true });
  const permitidas: string[] = [];
  for (const c of sensibles) {
    // Solo filas de Beto que ya tienen ese mismo valor: el update nunca cambia nada.
    let q = beto.from(t.nombre).update({ [c]: fila[c] }).eq(pk, fila[pk]).eq(dueno, betoId);
    q = fila[c] === null ? q.is(c, null) : q.eq(c, fila[c] as string);
    const { data, error } = await q.select(pk);
    if (error && !esBloqueo(error.code)) return evaluarA4(t.nombre, { error: falla(error) });
    if (data?.length) permitidas.push(c);
  }
  return evaluarA4(t.nombre, { permitidas });
}

// Borra a Beto y las filas que un trigger le haya creado. Nunca toca filas de otros.
async function limpiarBeto(admin: SupabaseClient, betoId: string, email: string, tablas: Tabla[]) {
  for (const t of tablas) {
    const dueno = detectarDueno(t);
    if (dueno) await admin.from(t.nombre).delete().eq(dueno, betoId);
  }
  const { error } = await admin.auth.admin.deleteUser(betoId);
  if (error) throw new Error(`No pude borrar al usuario de prueba ${email}. Borralo a mano en Authentication → Users.`);
}
