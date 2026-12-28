import { describe, expect, it } from "vitest";
import { promptIA } from "./prompt";

const pedidos = {
  tabla: "pedidos",
  ataque: "Beto lee datos de otros",
  severidad: "Alto",
  detalle: "Beto leyó 3 filas de otros usuarios en `pedidos`.",
  porQue: "La política de lectura no compara el dueño.",
  sql: "create policy x on public.pedidos for select using ((select auth.uid()) = user_id);",
};

describe("prompt para IA", () => {
  it("incluye cada agujero con su SQL y pide una migración", () => {
    const p = promptIA([pedidos, { ...pedidos, tabla: "perfiles", severidad: null }], "es");
    expect(p).toContain("estos 2 agujeros");
    expect(p).toContain("## 1. `pedidos`: Beto lee datos de otros (Alto)");
    expect(p).toContain("## 2. `perfiles`: Beto lee datos de otros\n");
    expect(p).toContain("```sql\ncreate policy x on public.pedidos");
    expect(p).toContain("migración nueva");
  });

  it("sale en inglés y en singular", () => {
    const p = promptIA([pedidos], "en");
    expect(p).toContain("this RLS security hole");
    expect(p).toContain("new migration");
  });
});
