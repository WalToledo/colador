// Funciones puras: qué tablas hay, quién es el dueño, qué columnas son sensibles y qué es rojo.

export type Estado = "rojo" | "verde" | "gris";
export type Ataque = "A1" | "A2" | "A3" | "A4";
export type Tabla = { nombre: string; columnas: string[]; pk: string | null };

const DUENOS = ["user_id", "owner_id", "profile_id", "created_by", "author_id"];
const TABLAS_PERFIL = ["profiles", "perfiles", "users"];
const SENSIBLES = ["is_admin", "admin", "role", "rol", "plan", "payment_status", "paid", "credits", "balance", "verified"];

// Mapa OpenAPI (Swagger 2) de GET /rest/v1/ → tablas y columnas expuestas.
export function tablasDesdeOpenApi(spec: unknown): Tabla[] {
  const defs = (spec as { definitions?: Record<string, { properties?: Record<string, { description?: string }> }> })?.definitions ?? {};
  return Object.entries(defs).map(([nombre, d]) => {
    const props = Object.entries(d.properties ?? {});
    // PostgREST marca la clave primaria con "<pk/>" en la descripción de la columna.
    // Con clave compuesta no hay forma segura de apuntar a una sola fila: se saltean A3/A4.
    const pks = props.filter(([, p]) => p?.description?.includes("<pk/>"));
    const pk = pks.length === 1 ? pks[0][0] : null;
    return { nombre, columnas: props.map(([c]) => c), pk };
  });
}

// shortcut: detección por nombre; mejorar leyendo las foreign keys cuando haya tiempo.
export function detectarDueno({ nombre, columnas }: Pick<Tabla, "nombre" | "columnas">): string | null {
  const porNombre = DUENOS.find((c) => columnas.includes(c));
  if (porNombre) return porNombre;
  if (TABLAS_PERFIL.includes(nombre.toLowerCase()) && columnas.includes("id")) return "id";
  return null;
}

export function detectarSensibles(columnas: string[]): string[] {
  return columnas.filter((c) => SENSIBLES.includes(c.toLowerCase()));
}

export type Resultado = { tabla: string; ataque: Ataque; estado: Estado; detalle: string };

const filas = (n: number) => (n >= 5 ? "5 o más filas" : n === 1 ? "1 fila" : `${n} filas`);

// A1 · Un desconocido lee. `n` = filas devueltas (limit 5); `bloqueado` = la API negó el acceso.
export function evaluarA1(tabla: string, r: { n: number } | { bloqueado: true } | { error: string }): Resultado {
  const base = { tabla, ataque: "A1" as const };
  if ("error" in r) return { ...base, estado: "gris", detalle: `No se pudo probar: ${r.error}` };
  if ("bloqueado" in r || r.n === 0) return { ...base, estado: "verde", detalle: `Un desconocido no pudo leer nada de \`${tabla}\`.` };
  return { ...base, estado: "rojo", detalle: `Un desconocido, sin iniciar sesión, leyó ${filas(r.n)} de \`${tabla}\`. ¿Es pública a propósito?` };
}

// A2 · Beto lee datos de otros: cuenta filas cuya columna dueña no es Beto.
export function contarAjenas(rows: Record<string, unknown>[], dueno: string, betoId: string): number {
  return rows.filter((f) => f[dueno] != null && f[dueno] !== betoId).length;
}

export function evaluarA2(tabla: string, r: { ajenas: number } | { bloqueado: true } | { error: string }): Resultado {
  const base = { tabla, ataque: "A2" as const };
  if ("error" in r) return { ...base, estado: "gris", detalle: `No se pudo probar: ${r.error}` };
  if ("bloqueado" in r || r.ajenas === 0) return { ...base, estado: "verde", detalle: `Beto no pudo leer filas de otros usuarios en \`${tabla}\`.` };
  return { ...base, estado: "rojo", detalle: `Beto leyó ${filas(r.ajenas)} de otros usuarios en \`${tabla}\`.` };
}

// Códigos de PostgREST/Postgres que significan "acceso negado" (= la defensa funcionó).
export function esBloqueo(code: string | undefined): boolean {
  return code === "42501" || code === "PGRST301" || code === "PGRST302";
}

// Solo se aceptan proyectos de Supabase: evita que el servidor haga requests a cualquier host.
// shortcut: no acepta custom domains; sumarlos si alguien los pide.
export function urlValida(u: string): string | null {
  try {
    const url = new URL(u.trim());
    if (url.protocol !== "https:" || !url.hostname.endsWith(".supabase.co")) return null;
    return url.origin;
  } catch {
    return null;
  }
}

type Prueba = { escribio: boolean } | { bloqueado: true } | { error: string } | { sinFila: true };

// A3 · Beto edita datos de otros: update sin cambios sobre una fila ajena, con .select().
// Un update bloqueado por RLS no da error: devuelve 0 filas. `escribio` = volvió la fila.
export function evaluarA3(tabla: string, r: Prueba): Resultado {
  const base = { tabla, ataque: "A3" as const };
  if ("error" in r) return { ...base, estado: "gris", detalle: `No se pudo probar: ${r.error}` };
  if ("sinFila" in r) return { ...base, estado: "gris", detalle: `No se pudo probar: \`${tabla}\` no tiene filas de otros usuarios.` };
  if ("bloqueado" in r || !r.escribio) return { ...base, estado: "verde", detalle: `Beto no pudo editar filas de otros usuarios en \`${tabla}\`.` };
  return { ...base, estado: "rojo", detalle: `Beto tiene permiso para editar filas de otros usuarios en \`${tabla}\` (probado reescribiendo el mismo valor).` };
}

// A4 · Beto se sube de rango: `permitidas` = columnas sensibles de su propia fila que pudo escribir.
export function evaluarA4(tabla: string, r: { permitidas: string[] } | { sinFila: true } | { error: string }): Resultado {
  const base = { tabla, ataque: "A4" as const };
  if ("error" in r) return { ...base, estado: "gris", detalle: `No se pudo probar: ${r.error}` };
  if ("sinFila" in r) return { ...base, estado: "gris", detalle: `No se pudo probar: Beto no tiene una fila propia en \`${tabla}\`.` };
  if (r.permitidas.length === 0) return { ...base, estado: "verde", detalle: `Beto no pudo tocar columnas sensibles de \`${tabla}\`.` };
  return { ...base, estado: "rojo", detalle: `Beto puede cambiarse ${r.permitidas.map((c) => `\`${c}\``).join(", ")} en \`${tabla}\` (probado reescribiendo el mismo valor).` };
}

// SQL del arreglo para un rojo: solo usa nombres de tabla y columnas.
// Para A2/A3 reemplaza las políticas de ese comando por una que compara el dueño con quien pide.
export function sqlArreglo(ataque: Ataque, t: Tabla, dueno: string | null): string {
  // Nombres con saltos de línea o $ podrían escaparse de un comentario o del bloque do: no se arma SQL.
  if ([t.nombre, dueno ?? "", ...t.columnas].some((n) => /[\r\n$]/.test(n)))
    return `-- La tabla tiene nombres con caracteres especiales: armá el arreglo a mano.`;
  const tabla = `public.${ident(t.nombre)}`;
  const reemplazar = (cmd: "SELECT" | "UPDATE") =>
    [
      `-- Borra las políticas de ${cmd.toLowerCase()} actuales de ${t.nombre} y crea una que solo deja pasar al dueño.`,
      `do $$ declare p record; begin`,
      `  for p in select policyname from pg_policies where schemaname = 'public' and tablename = '${t.nombre.replaceAll("'", "''")}' and cmd = '${cmd}' loop`,
      `    execute format('drop policy %I on ${tabla.replaceAll("'", "''")}', p.policyname);`,
      `  end loop;`,
      `end $$;`,
      `create policy "colador: solo el dueño ${cmd === "SELECT" ? "lee" : "edita"}" on ${tabla}`,
      `  for ${cmd.toLowerCase()} to authenticated`,
      `  using ((select auth.uid()) = ${ident(dueno!)})${cmd === "UPDATE" ? `\n  with check ((select auth.uid()) = ${ident(dueno!)})` : ""};`,
    ].join("\n");

  if (ataque === "A1") {
    if (dueno) return `-- Nadie sin sesión debería leer ${t.nombre}.\nrevoke select on ${tabla} from anon;\n\n${reemplazar("SELECT")}`;
    return `-- Si ${t.nombre} no tiene que ser pública:\nalter table ${tabla} enable row level security;\nrevoke select on ${tabla} from anon;`;
  }
  if (ataque === "A2") return reemplazar("SELECT");
  if (ataque === "A3") return reemplazar("UPDATE");
  const sensibles = detectarSensibles(t.columnas);
  const editables = t.columnas.filter((c) => !sensibles.includes(c) && c !== t.pk && c !== dueno);
  return [
    `-- RLS decide qué filas, no qué columnas: se permite editar solo las columnas no sensibles.`,
    `revoke update on ${tabla} from authenticated;`,
    editables.length ? `grant update (${editables.map(ident).join(", ")}) on ${tabla} to authenticated;` : `-- ${t.nombre} no tiene columnas no sensibles para editar.`,
  ].join("\n");
}

// Identificador SQL seguro: comillas dobles solo si hacen falta.
function ident(n: string): string {
  return /^[a-z_][a-z0-9_]*$/.test(n) ? n : `"${n.replaceAll('"', '""')}"`;
}

export type Severidad = "critico" | "alto" | "medio";

// Datos personales detectados por el nombre de la columna, nunca leyendo valores.
const PERSONALES: [RegExp, string][] = [
  [/e?mail/i, "emails"],
  [/telefono|phone/i, "teléfonos"],
  [/dni|documento/i, "documentos"],
  [/direccion|address/i, "direcciones"],
  [/nacimiento|birth/i, "fechas de nacimiento"],
  [/nombre|name/i, "nombres"],
];

export function datosPersonales(columnas: string[]): string[] {
  return PERSONALES.filter(([re]) => columnas.some((c) => re.test(c))).map(([, nombre]) => nombre);
}

// Un rojo de lectura (A1/A2) sobre una tabla con datos personales es crítico y el detalle lo dice.
// Otros rojos: A1 sin datos personales es medio (puede ser pública a propósito), el resto alto.
export function conSeveridad(r: Resultado, columnas: string[]): Resultado & { severidad: Severidad | null } {
  if (r.estado !== "rojo") return { ...r, severidad: null };
  const datos = r.ataque === "A1" || r.ataque === "A2" ? datosPersonales(columnas) : [];
  if (datos.length) {
    const lista = datos.length > 1 ? `${datos.slice(0, -1).join(", ")} y ${datos.at(-1)}` : datos[0];
    return { ...r, severidad: "critico", detalle: r.detalle.replace(/(\d+ o más filas|\d+ filas?)/, `$1 con ${lista}`) };
  }
  return { ...r, severidad: r.ataque === "A1" ? "medio" : "alto" };
}
