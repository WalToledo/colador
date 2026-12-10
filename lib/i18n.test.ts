import { describe, expect, it } from "vitest";
import { codigoError, detalleEn } from "./i18n";
import { conSeveridad, evaluarA1, evaluarA2, evaluarA3, evaluarA4 } from "./reglas";

const en = (r: { tabla: string; ataque: string; estado: string; detalle: string }) => detalleEn(r);

describe("detalle en inglés a partir de las plantillas del motor", () => {
  it("A1 y A2", () => {
    expect(en(evaluarA1("t", { n: 5 }))).toBe("A stranger read 5 or more rows from `t` without signing in. Is it public on purpose?");
    expect(en(evaluarA2("pedidos", { ajenas: 3 }))).toBe("Beto read 3 rows from other users in `pedidos`.");
    const critico = conSeveridad(evaluarA2("c", { ajenas: 1 }), ["email", "telefono"]);
    expect(en(critico)).toBe("Beto read 1 row with emails, phone numbers from other users in `c`.");
    expect(en(evaluarA2("p", { bloqueado: true }))).toBe("Beto couldn't read other users' rows in `p`.");
  });
  it("A3, A4 y grises", () => {
    expect(en(evaluarA3("t", { escribio: true }))).toContain("Beto can edit other users' rows in `t`");
    expect(en(evaluarA4("perfiles", { permitidas: ["is_admin", "plan"] }))).toBe(
      "Beto can change `is_admin`, `plan` in `perfiles` (tested by rewriting the same value).",
    );
    expect(en(evaluarA4("pedidos", { sinFila: true }))).toBe("Couldn't test: Beto has no row of his own in `pedidos`.");
    expect(en(evaluarA3("t", { sinFila: true }))).toBe("Couldn't test: `t` has no rows from other users.");
    expect(en(evaluarA1("t", { error: "error 42P01" }))).toBe("Couldn't test: error 42P01");
  });
  it("errores del servidor a código", () => {
    expect(codigoError("La URL tiene que ser https://<ref>.supabase.co")).toBe("url");
    expect(codigoError("No pude crear el usuario de prueba: x")).toBe("crearBeto");
    expect(codigoError("algo raro")).toBe("generico");
    expect(codigoError("rechazado")).toBe("rechazado");
  });
});

import { sqlEn } from "./i18n";
import { sqlArreglo } from "./reglas";

describe("SQL del arreglo en inglés", () => {
  it("traduce comentarios y nombres de política sin tocar el SQL", () => {
    const t = { nombre: "pedidos", columnas: ["id", "user_id"], pk: "id" };
    const a2 = sqlEn(sqlArreglo("A2", t, "user_id"));
    expect(a2).toContain("-- Drops the current select policies on pedidos and creates one that only lets the owner through.");
    expect(a2).toContain('"colador: only the owner reads"');
    expect(a2).toContain("using ((select auth.uid()) = user_id);");
    expect(sqlEn(sqlArreglo("A4", { nombre: "perfiles", columnas: ["id", "nombre", "is_admin"], pk: "id" }, "id"))).toMatch(/^-- RLS decides which rows/);
    expect(sqlEn(sqlArreglo("A1", t, "user_id"))).toContain("-- Nobody without a session should read pedidos.");
  });
});
