"use client";

import { createClient } from "@supabase/supabase-js";
import { useMemo, useState } from "react";

type Fila = { id: number; tabla: string; ataque: string; estado: "rojo" | "verde" | "gris"; detalle: string };

const ATAQUES: Record<string, string> = {
  A1: "Un desconocido lee",
  A2: "Beto lee datos de otros",
  A3: "Beto edita datos de otros",
  A4: "Beto se sube de rango",
};
const ICONO = { rojo: "🔴", verde: "✅", gris: "⚪" };

const colador = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
  auth: { persistSession: false },
});

export default function Escaner() {
  // Las claves quedan solo en el estado de React: se pierden al cerrar la pestaña, nunca van a localStorage.
  const [url, setUrl] = useState("");
  const [publica, setPublica] = useState("");
  const [secreta, setSecreta] = useState("");
  const [confirmo, setConfirmo] = useState(false);
  const [filas, setFilas] = useState<Fila[]>([]);
  const [corriendo, setCorriendo] = useState(false);
  const [error, setError] = useState("");

  async function atacar(e: React.FormEvent) {
    e.preventDefault();
    const scanId = crypto.randomUUID();
    setFilas([]);
    setError("");
    setCorriendo(true);
    const agregar = (f: Fila) => setFilas((prev) => (prev.some((p) => p.id === f.id) ? prev : [...prev, f]));

    const canal = colador
      .channel(`scan-${scanId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "resultados", filter: `scan_id=eq.${scanId}` }, (p) =>
        agregar(p.new as Fila),
      );
    await new Promise<void>((ok) => canal.subscribe(() => ok()));
    // Realtime tarda un instante en empezar a mandar cambios después de SUBSCRIBED.
    await new Promise((r) => setTimeout(r, 1500));

    try {
      const res = await fetch("/api/escanear", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, publica, secreta, confirmo, scanId }),
      });
      const json = await res.json();
      if (json.error) setError(json.error);
      // Por si Realtime se perdió alguna fila: traigo todo lo del escaneo al terminar.
      const { data } = await colador.from("resultados").select("*").eq("scan_id", scanId).order("id");
      data?.forEach(agregar);
    } catch {
      setError("No pude conectar con el servidor.");
    } finally {
      setCorriendo(false);
      colador.removeChannel(canal);
    }
  }

  const tablas = useMemo(() => [...new Set(filas.map((f) => f.tabla))], [filas]);
  const rojos = filas.filter((f) => f.estado === "rojo").length;
  const celda = (t: string, a: string) => filas.find((f) => f.tabla === t && f.ataque === a);

  return (
    <div className="mt-8 space-y-8">
      <form onSubmit={atacar} className="grid gap-4 rounded-xl border border-zinc-300 p-6 dark:border-zinc-700">
        <label className="grid gap-1">
          <span className="text-sm font-medium">URL del proyecto</span>
          <input required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://xxxx.supabase.co" className="rounded border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" />
        </label>
        <label className="grid gap-1">
          <span className="text-sm font-medium">Clave pública (anon / publishable)</span>
          <input required value={publica} onChange={(e) => setPublica(e.target.value)} autoComplete="off" className="rounded border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm dark:border-zinc-700" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1">
            <span className="text-sm font-medium">Clave secreta (service_role / secret)</span>
            <input required type="password" value={secreta} onChange={(e) => setSecreta(e.target.value)} autoComplete="off" className="rounded border border-zinc-300 bg-transparent px-3 py-2 font-mono text-sm dark:border-zinc-700" />
          </label>
          <p className="text-sm text-zinc-500">
            La clave secreta es la prueba de que el proyecto es tuyo. Se usa solo durante el escaneo y no se guarda. Recomendado: probá contra un branch o un proyecto de staging.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input required type="checkbox" checked={confirmo} onChange={(e) => setConfirmo(e.target.checked)} />
          Confirmo que este proyecto es mío o tengo permiso para probarlo
        </label>
        <button disabled={corriendo} className="rounded-lg bg-red-600 px-6 py-4 text-xl font-bold text-white hover:bg-red-700 disabled:opacity-50">
          {corriendo ? "Atacando…" : "Atacar mi proyecto"}
        </button>
      </form>

      {error && <p role="alert" className="rounded border border-red-400 bg-red-50 p-3 text-red-800 dark:bg-red-950 dark:text-red-200">{error}</p>}

      {filas.length > 0 && (
        <section className="space-y-4">
          <p className="text-4xl font-bold" aria-live="polite">
            {rojos} de {filas.length} pruebas en rojo
          </p>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-zinc-300 dark:border-zinc-700">
                  <th className="p-2">Tabla</th>
                  {Object.entries(ATAQUES).map(([a, n]) => (
                    <th key={a} className="p-2">{a} · {n}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tablas.map((t) => (
                  <tr key={t} className="border-b border-zinc-200 align-top dark:border-zinc-800">
                    <td className="p-2 font-mono">{t}</td>
                    {Object.keys(ATAQUES).map((a) => {
                      const f = celda(t, a);
                      return (
                        <td key={a} className="p-2 text-sm">
                          {f ? <>{ICONO[f.estado]} {f.detalle}</> : <span className="text-zinc-400">—</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
