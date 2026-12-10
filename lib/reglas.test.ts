import { describe, expect, it } from "vitest";
import { evaluarA3, evaluarA4, contarAjenas, detectarDueno, detectarSensibles, evaluarA1, evaluarA2, tablasDesdeOpenApi, urlValida } from "./reglas";

describe("descubrimiento", () => {
  it("lee tablas y columnas del OpenAPI", () => {
    const spec = { definitions: { pedidos: { properties: { id: { description: "Note:\nThis is a Primary Key.<pk/>" }, user_id: {} } }, vacia: {} } };
    expect(tablasDesdeOpenApi(spec)).toEqual([
      { nombre: "pedidos", columnas: ["id", "user_id"], pk: "id" },
      { nombre: "vacia", columnas: [], pk: null },
    ]);
    expect(tablasDesdeOpenApi({})).toEqual([]);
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
    expect(evaluarA4("perfiles", { permitidas: ["is_admin"] })).toMatchObject({ estado: "rojo", detalle: "Beto puede cambiarse `is_admin` en `perfiles` (probado sin cambiar nada)." });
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
