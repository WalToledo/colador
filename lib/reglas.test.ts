import { describe, expect, it } from "vitest";
import { conSeveridad, datosPersonales, sqlArreglo, evaluarA3, evaluarA4, contarAjenas, detectarDueno, detectarSensibles, evaluarA1, evaluarA2, tablasDesdeOpenApi, urlValida } from "./reglas";

describe("descubrimiento", () => {
  it("lee tablas y columnas del OpenAPI", () => {
    const spec = { definitions: { pedidos: { properties: { id: { description: "Note:\nThis is a Primary Key.<pk/>" }, user_id: {} } }, vacia: {} } };
    expect(tablasDesdeOpenApi(spec)).toEqual([
      { nombre: "pedidos", columnas: ["id", "user_id"], pk: "id" },
      { nombre: "vacia", columnas: [], pk: null },
    ]);
    expect(tablasDesdeOpenApi({})).toEqual([]);
  });

  it("con clave primaria compuesta no hay pk", () => {
    const pk = { description: "<pk/>" };
    expect(tablasDesdeOpenApi({ definitions: { t: { properties: { tenant_id: pk, id: pk } } } })[0].pk).toBeNull();
  });

  it("detecta la columna dueña", () => {
    expect(detectarDueno({ nombre: "pedidos", columnas: ["id", "user_id"] })).toBe("user_id");
    expect(detectarDueno({ nombre: "posts", columnas: ["id", "author_id"] })).toBe("author_id");
    expect(detectarDueno({ nombre: "perfiles", columnas: ["id", "nombre"] })).toBe("id");
    expect(detectarDueno({ nombre: "Profiles", columnas: ["id"] })).toBe("id");
    expect(detectarDueno({ nombre: "productos", columnas: ["id", "precio"] })).toBeNull();
  });

  it("detecta columnas sensibles", () => {
    expect(detectarSensibles(["id", "is_admin", "nombre", "Plan", "credits"])).toEqual(["is_admin", "Plan", "credits"]);
  });
});

describe("rojo o verde", () => {
  it("A1", () => {
    expect(evaluarA1("t", { n: 3 }).estado).toBe("rojo");
    expect(evaluarA1("t", { n: 3 }).detalle).toContain("¿Es pública a propósito?");
    expect(evaluarA1("t", { n: 0 }).estado).toBe("verde");
    expect(evaluarA1("t", { bloqueado: true }).estado).toBe("verde");
    expect(evaluarA1("t", { error: "x" }).estado).toBe("gris");
  });

  it("A2 cuenta solo filas ajenas", () => {
    const rows = [{ user_id: "beto" }, { user_id: "ana" }, { user_id: "ana" }, { user_id: null }];
    expect(contarAjenas(rows, "user_id", "beto")).toBe(2);
    expect(evaluarA2("pedidos", { ajenas: 3 })).toMatchObject({ estado: "rojo", detalle: "Beto leyó 3 filas de otros usuarios en `pedidos`." });
    expect(evaluarA2("pedidos", { ajenas: 0 }).estado).toBe("verde");
    expect(evaluarA2("pedidos", { bloqueado: true }).estado).toBe("verde");
  });

  it("A3: el update sin cambios que devuelve la fila es rojo", () => {
    expect(evaluarA3("t", { escribio: true }).estado).toBe("rojo");
    expect(evaluarA3("t", { escribio: false }).estado).toBe("verde");
    expect(evaluarA3("t", { bloqueado: true }).estado).toBe("verde");
    expect(evaluarA3("t", { sinFila: true }).estado).toBe("gris");
  });

  it("A4: columnas sensibles escribibles son rojo", () => {
    expect(evaluarA4("perfiles", { permitidas: ["is_admin"] })).toMatchObject({ estado: "rojo", detalle: "Beto puede cambiarse `is_admin` en `perfiles` (probado reescribiendo el mismo valor)." });
    expect(evaluarA4("perfiles", { permitidas: [] }).estado).toBe("verde");
    expect(evaluarA4("perfiles", { sinFila: true }).estado).toBe("gris");
  });

  it("solo acepta URLs https de supabase.co", () => {
    expect(urlValida("https://abc.supabase.co/")).toBe("https://abc.supabase.co");
    expect(urlValida("http://abc.supabase.co")).toBeNull();
    expect(urlValida("https://evil.com")).toBeNull();
    expect(urlValida("https://abc.supabase.co.evil.com")).toBeNull();
    expect(urlValida("nada")).toBeNull();
  });
});

describe("SQL del arreglo", () => {
  const pedidos = { nombre: "pedidos", columnas: ["id", "user_id", "monto", "payment_status"], pk: "id" };
  it("A2 reemplaza las políticas de select por una del dueño", () => {
    const sql = sqlArreglo("A2", pedidos, "user_id");
    expect(sql).toContain("cmd = 'SELECT'");
    expect(sql).toContain("for select to authenticated");
    expect(sql).toContain("using ((select auth.uid()) = user_id);");
  });
  it("A3 usa update con with check", () => {
    expect(sqlArreglo("A3", pedidos, "user_id")).toContain("with check ((select auth.uid()) = user_id);");
  });
  it("A4 revoca update y devuelve solo columnas no sensibles", () => {
    const perfiles = { nombre: "perfiles", columnas: ["id", "nombre", "is_admin"], pk: "id" };
    expect(sqlArreglo("A4", perfiles, "id")).toBe(
      "-- RLS decide qué filas, no qué columnas: se permite editar solo las columnas no sensibles.\nrevoke update on public.perfiles from authenticated;\ngrant update (nombre) on public.perfiles to authenticated;",
    );
  });
  it("no arma SQL con nombres que podrían inyectar", () => {
    const t = { nombre: "x\ndrop table y; --", columnas: ["id"], pk: "id" };
    expect(sqlArreglo("A2", t, "id")).toBe("-- La tabla tiene nombres con caracteres especiales: armá el arreglo a mano.");
    expect(sqlArreglo("A2", { nombre: "a$$b", columnas: [], pk: "id" }, "user_id")).toContain("a mano");
  });

  it("A1 sin dueño habilita RLS", () => {
    expect(sqlArreglo("A1", { nombre: "Mi Tabla", columnas: [], pk: null }, null)).toContain('alter table public."Mi Tabla" enable row level security;');
  });
});

describe("severidad", () => {
  it("detecta datos personales por nombre de columna", () => {
    expect(datosPersonales(["id", "user_email", "telefono", "monto"])).toEqual(["emails", "teléfonos"]);
    expect(datosPersonales(["id", "monto"])).toEqual([]);
  });
  it("A2 rojo con emails es crítico y lo dice", () => {
    const r = conSeveridad({ tabla: "clientes", ataque: "A2", estado: "rojo", detalle: "Beto leyó 3 filas de otros usuarios en `clientes`." }, ["id", "user_id", "email"]);
    expect(r).toMatchObject({ severidad: "critico", detalle: "Beto leyó 3 filas con emails de otros usuarios en `clientes`." });
  });
  it("sin datos personales: A1 medio, el resto alto, verde sin severidad", () => {
    expect(conSeveridad({ tabla: "t", ataque: "A1", estado: "rojo", detalle: "" }, ["id"]).severidad).toBe("medio");
    expect(conSeveridad({ tabla: "t", ataque: "A4", estado: "rojo", detalle: "" }, ["email"]).severidad).toBe("alto");
    expect(conSeveridad({ tabla: "t", ataque: "A2", estado: "verde", detalle: "" }, ["email"]).severidad).toBeNull();
  });
});
