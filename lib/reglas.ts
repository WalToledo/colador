// Funciones puras: qué tablas hay, quién es el dueño, qué columnas son sensibles y qué es rojo.

export type Estado = "rojo" | "verde" | "gris";
export type Ataque = "A1" | "A2";
export type Tabla = { nombre: string; columnas: string[] };

const DUENOS = ["user_id", "owner_id", "profile_id", "created_by", "author_id"];
const TABLAS_PERFIL = ["profiles", "perfiles", "users"];
const SENSIBLES = ["is_admin", "admin", "role", "rol", "plan", "payment_status", "paid", "credits", "balance", "verified"];

// Mapa OpenAPI (Swagger 2) de GET /rest/v1/ → tablas y columnas expuestas.
export function tablasDesdeOpenApi(spec: unknown): Tabla[] {
  const defs = (spec as { definitions?: Record<string, { properties?: Record<string, unknown> }> })?.definitions ?? {};
  return Object.entries(defs).map(([nombre, d]) => ({ nombre, columnas: Object.keys(d.properties ?? {}) }));
}

// shortcut: detección por nombre; mejorar leyendo las foreign keys cuando haya tiempo.
export function detectarDueno({ nombre, columnas }: Tabla): string | null {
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
