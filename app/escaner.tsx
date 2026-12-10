"use client";

import { createClient } from "@supabase/supabase-js";
import { useEffect, useMemo, useRef, useState } from "react";

type Estado = "rojo" | "verde" | "gris";
type Fila = {
  id: number;
  tabla: string;
  ataque: string;
  estado: Estado;
  detalle: string;
  arreglo: string | null;
  severidad: "critico" | "alto" | "medio" | null;
};

const SEVERIDAD = {
  critico: { texto: "Crítico", clase: "bg-fuga text-fondo" },
  alto: { texto: "Alto", clase: "border border-fuga text-fuga" },
  medio: { texto: "Medio", clase: "border border-apagado text-apagado" },
};

function Etiqueta({ s }: { s: Fila["severidad"] }) {
  if (!s) return null;
  return (
    <span
      className={`ml-2 inline-block rounded px-1.5 py-0.5 align-middle font-mono text-[0.7rem] font-bold ${SEVERIDAD[s].clase}`}
    >
      {SEVERIDAD[s].texto}
    </span>
  );
}

const ATAQUES: Record<string, string> = {
  A1: "Un desconocido lee",
  A2: "Beto lee datos de otros",
  A3: "Beto edita datos de otros",
  A4: "Beto se sube de rango",
};
const POR_QUE: Record<string, string> = {
  A1: "La política de lectura deja pasar a quien no inició sesión. La clave pública viaja en tu frontend: cualquiera la copia y lee esta tabla.",
  A2: "La política de lectura chequea que haya una sesión, no que la fila sea de quien la pide. Cualquier usuario logueado ve las filas de todos.",
  A3: "La política de update no compara el dueño de la fila con quien edita. Cualquier usuario logueado puede pisar datos ajenos.",
  A4: "RLS decide qué filas se pueden editar, no qué columnas. Si el usuario puede editar su fila, también puede cambiarse las columnas sensibles.",
};
// Líneas del log en vivo: qué intenta Beto y cómo le fue. Solo nombres de tablas, nunca datos.
type Linea = { id: number; tipo: "intento" | Estado | "info"; texto: string };
const INTENTO: Record<string, (t: string) => string> = {
  A1: (t) => `Un desconocido intenta leer ${t}…`,
  A2: (t) => `Beto intenta leer filas de otros en ${t}…`,
  A3: (t) => `Beto intenta editar una fila ajena en ${t}…`,
  A4: (t) => `Beto intenta cambiarse columnas sensibles en ${t}…`,
};
const COLOR_LINEA: Record<Linea["tipo"], string> = {
  intento: "text-apagado",
  info: "text-gris",
  rojo: "text-fuga",
  verde: "text-sellado",
  gris: "text-gris",
};
const PREFIJO: Record<Linea["tipo"], string> = {
  intento: "›",
  info: "$",
  rojo: "⚠",
  verde: "✓",
  gris: "·",
};

function Terminal({
  lineas,
  corriendo,
}: {
  lineas: Linea[];
  corriendo: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight });
  }, [lineas.length]);
  return (
    <div className="overflow-hidden rounded-lg border border-linea bg-fondo">
      <div className="flex items-center gap-2 border-b border-linea px-4 py-2">
        <span
          className={`size-2 rounded-full ${corriendo ? "bg-fuga" : "bg-gris"}`}
          aria-hidden
        />
        <span className="text-xs text-apagado">
          {corriendo ? "Ataque en curso" : "Log del ataque"}
        </span>
      </div>
      <div
        ref={ref}
        role="log"
        className="h-56 overflow-y-auto px-4 py-3 font-mono text-[0.7rem] leading-relaxed sm:text-[0.8rem]"
      >
        {lineas.map((l) => (
          <p key={l.id} className={`flex gap-2 ${COLOR_LINEA[l.tipo]}`}>
            <span aria-hidden className="w-3 shrink-0">
              {PREFIJO[l.tipo]}
            </span>
            <span>{l.texto}</span>
          </p>
        ))}
        {corriendo && <p className="cursor text-apagado" />}
      </div>
    </div>
  );
}

const ICONO: Record<Estado, string> = { rojo: "🔴", verde: "✅", gris: "⚪" };
const AGUJERO: Record<Estado, string> = {
  rojo: "bg-fuga shadow-[0_0_12px_var(--color-fuga)]",
  verde: "bg-sellado",
  gris: "bg-gris",
};

const colador = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  {
    auth: { persistSession: false },
  },
);

// Los nombres entre `backticks` del detalle se muestran como código.
function Detalle({ texto }: { texto: string }) {
  return (
    <>
      {texto.split("`").map((parte, i) =>
        i % 2 ? (
          <code key={i} className="font-mono text-[0.85em] text-texto">
            {parte}
          </code>
        ) : (
          parte
        ),
      )}
    </>
  );
}

const campo =
  "w-full rounded-md border border-linea bg-fondo px-3 py-3 text-base text-texto placeholder:text-gris focus:border-sellado focus:outline-none";

type Props = { oauth: boolean; conectado: boolean; errorOAuth: string };

export default function Escaner({ oauth, conectado, errorOAuth }: Props) {
  const [manual, setManual] = useState(!oauth);
  const [proyectos, setProyectos] = useState<
    { ref: string; name: string }[] | null
  >(null);
  const [ref, setRef] = useState("");
  // Las claves quedan solo en el estado de React: se pierden al cerrar la pestaña, nunca van a localStorage.
  const [url, setUrl] = useState("");
  const [publica, setPublica] = useState("");
  const [secreta, setSecreta] = useState("");
  const [confirmo, setConfirmo] = useState(false);
  const [filas, setFilas] = useState<Fila[]>([]);
  // Resultado del escaneo anterior, para mostrar el antes/después de "Volver a atacar".
  const [previo, setPrevio] = useState<Fila[] | null>(null);
  const [copiado, setCopiado] = useState<number | null>(null);
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [corriendo, setCorriendo] = useState(false);
  const [error, setError] = useState(errorOAuth);

  useEffect(() => {
    if (!oauth || !conectado) return;
    fetch("/api/proyectos")
      .then((r) => r.json())
      .then((j) => {
        if (j.error) return setError(j.error);
        setProyectos(j);
        setRef(j[0]?.ref ?? "");
      })
      .catch(() => setError("No pude traer tus proyectos de Supabase."));
  }, [oauth, conectado]);

  async function atacar(e?: React.FormEvent) {
    e?.preventDefault();
    const scanId = crypto.randomUUID();
    setFilas([]);
    let n = 0;
    const log = (tipo: Linea["tipo"], texto: string) =>
      setLineas((prev) => [...prev, { id: n++, tipo, texto }]);
    setLineas([]);
    log(
      "info",
      "Leyendo el mapa de tablas y creando a Beto, un usuario de prueba",
    );
    setError("");
    setCorriendo(true);
    const agregar = (f: Fila) =>
      setFilas((prev) =>
        prev.some((p) => p.id === f.id) ? prev : [...prev, f],
      );

    // El servidor manda cada resultado por Broadcast al canal de este escaneo: solo lo escucha
    // quien conoce el scan_id. La tabla `resultados` no se puede leer desde el navegador.
    const canal = colador
      .channel(`scan:${scanId}`)
      .on("broadcast", { event: "intento" }, ({ payload }) =>
        log("intento", INTENTO[payload.ataque]?.(payload.tabla) ?? ""),
      )
      .on("broadcast", { event: "resultado" }, ({ payload }) => {
        const f = payload as Fila;
        agregar(f);
        log(
          f.estado,
          f.estado === "verde" ? "Bloqueado." : f.detalle.replaceAll("`", ""),
        );
      });
    await new Promise<void>((ok) => canal.subscribe(() => ok()));

    try {
      const res = await fetch("/api/escanear", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          manual
            ? { url, publica, secreta, confirmo, scanId }
            : { ref, confirmo, scanId },
        ),
      });
      const json = await res.json();
      if (json.error) setError(json.error);
      // La respuesta trae todas las filas en orden: corrige cualquier Broadcast perdido.
      if (Array.isArray(json.filas)) {
        setFilas(json.filas);
        const r = json.filas.filter((f: Fila) => f.estado === "rojo").length;
        log(
          "info",
          json.error
            ? "El escaneo se cortó."
            : `Listo: ${r} de ${json.filas.length} en rojo. Beto ya fue borrado.`,
        );
      }
    } catch {
      setError(
        "No pude conectar con el servidor de Colador. Revisá tu conexión y volvé a atacar.",
      );
    } finally {
      setCorriendo(false);
      colador.removeChannel(canal);
    }
  }

  const tablas = useMemo(
    () => [...new Set(filas.map((f) => f.tabla))],
    [filas],
  );
  const rojos = filas.filter((f) => f.estado === "rojo").length;
  const criticos = filas.filter((f) => f.severidad === "critico").length;
  const celda = (t: string, a: string) =>
    filas.find((f) => f.tabla === t && f.ataque === a);
  const rojas = filas.filter((f) => f.estado === "rojo" && f.arreglo);
  const antes = (t: string, a: string) =>
    previo?.find((f) => f.tabla === t && f.ataque === a);

  async function desconectar() {
    await fetch("/api/auth/supabase/logout", { method: "POST" });
    window.location.assign("/");
  }

  function volverAAtacar() {
    setPrevio(filas);
    atacar();
  }

  async function copiar(f: Fila) {
    await navigator.clipboard.writeText(f.arreglo ?? "");
    setCopiado(f.id);
  }

  return (
    <div className="mt-10 space-y-10">
      {!manual && !conectado ? (
        <div className="space-y-4 rounded-lg border border-linea bg-panel p-5 sm:p-7">
          <a
            href="/api/auth/supabase/login"
            className="pulsable ancho block w-full rounded-md bg-sellado px-6 py-4 text-center font-mono text-lg font-bold text-fondo hover:bg-[#74e9a4] sm:text-xl"
          >
            Conectar con Supabase
          </a>
          <p className="text-sm text-apagado">
            Elegís qué proyectos autorizar. Colador pide las claves en el
            servidor solo mientras ataca y no las guarda.
          </p>
          <button
            type="button"
            onClick={() => setManual(true)}
            className="text-sm text-apagado underline underline-offset-4 hover:text-texto"
          >
            Usar claves manualmente
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            setPrevio(null);
            atacar(e);
          }}
          className="space-y-5 rounded-lg border border-linea bg-panel p-5 sm:p-7"
        >
          {!manual ? (
            <label className="block space-y-1.5">
              <span className="text-sm text-apagado">Proyecto a atacar</span>
              <span className="flex gap-3">
                <select
                  required
                  value={ref}
                  onChange={(e) => setRef(e.target.value)}
                  disabled={!proyectos}
                  className={`${campo} min-w-0`}
                >
                  {!proyectos && <option>Cargando tus proyectos…</option>}
                  {proyectos?.length === 0 && (
                    <option value="">No autorizaste ningún proyecto</option>
                  )}
                  {proyectos?.map((p) => (
                    <option key={p.ref} value={p.ref}>
                      {p.name} ({p.ref})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={desconectar}
                  className="pulsable shrink-0 rounded-md border border-linea px-4 text-sm text-apagado hover:border-texto hover:text-texto"
                >
                  Desconectar
                </button>
              </span>
            </label>
          ) : (
            <>
              <label className="block space-y-1.5">
                <span className="text-sm text-apagado">URL del proyecto</span>
                <input
                  required
                  inputMode="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://xxxx.supabase.co"
                  className={campo}
                />
              </label>
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-sm text-apagado">
                    Clave pública (anon o publishable)
                  </span>
                  <input
                    required
                    value={publica}
                    onChange={(e) => setPublica(e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                    className={`${campo} font-mono text-sm`}
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-sm text-apagado">
                    Clave secreta (service_role o secret)
                  </span>
                  <input
                    required
                    type="password"
                    value={secreta}
                    onChange={(e) => setSecreta(e.target.value)}
                    autoComplete="off"
                    className={`${campo} font-mono text-sm`}
                  />
                </label>
              </div>
              <p className="border-l-2 border-sellado pl-3 text-sm leading-relaxed text-apagado">
                La clave secreta es la prueba de que el proyecto es tuyo. Se usa
                solo durante el escaneo y no se guarda. Recomendado: probá
                contra un branch o un proyecto de staging.
              </p>
            </>
          )}
          <label className="flex items-start gap-3 text-sm">
            <input
              required
              type="checkbox"
              checked={confirmo}
              onChange={(e) => setConfirmo(e.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-sellado"
            />
            Confirmo que este proyecto es mío o tengo permiso para probarlo
          </label>
          <button
            disabled={corriendo}
            className="pulsable ancho w-full rounded-md bg-fuga px-6 py-4 font-mono text-lg font-bold text-fondo hover:bg-[#ff7563] disabled:cursor-wait disabled:bg-linea disabled:text-apagado sm:text-xl"
          >
            {corriendo ? "Atacando…" : "Atacar mi proyecto"}
          </button>
          {oauth && (
            <button
              type="button"
              onClick={() => setManual(!manual)}
              className="text-sm text-apagado underline underline-offset-4 hover:text-texto"
            >
              {manual ? "Conectar con Supabase" : "Usar claves manualmente"}
            </button>
          )}
        </form>
      )}

      {error && (
        <div
          role="alert"
          className="aparece rounded-lg border border-fuga/60 bg-fuga/10 p-5"
        >
          <p className="font-mono text-sm font-bold text-fuga">
            El escaneo se cortó
          </p>
          <p className="mt-1.5">{error}</p>
        </div>
      )}

      {(corriendo || filas.length > 0) && (
        <section aria-label="Resultados" className="space-y-8">
          <div className="perforado grid gap-8 rounded-lg border border-linea p-6 sm:p-10 md:grid-cols-[1fr_16rem] md:items-end">
            <div>
              <p
                aria-live="polite"
                className="ancho font-mono leading-none font-extrabold"
              >
                <span
                  className={`text-[5.5rem] sm:text-[9rem] ${filas.length === 0 ? "text-gris" : rojos ? "text-fuga" : "text-sellado"}`}
                >
                  {filas.length ? rojos : "–"}
                </span>
                {filas.length > 0 && (
                  <span className="text-5xl text-apagado sm:text-7xl">
                    /{filas.length}
                  </span>
                )}
              </p>
              <p className="mt-3 text-xl font-semibold sm:text-2xl">
                {filas.length === 0
                  ? "Esperando el primer resultado"
                  : `${rojos === 1 ? "prueba" : "pruebas"} en rojo`}
              </p>
              {criticos > 0 && (
                <p className="mt-2 font-semibold text-fuga">
                  {criticos} {criticos === 1 ? "filtra" : "filtran"} datos
                  personales
                </p>
              )}
              <div className="mt-6 flex flex-wrap gap-2" aria-hidden>
                {filas.map((f) => (
                  <span
                    key={f.id}
                    className={`agujero size-4 rounded-full ${AGUJERO[f.estado]}`}
                  />
                ))}
                {corriendo && (
                  <span className="size-4 rounded-full border border-dashed border-apagado" />
                )}
              </div>
            </div>
            <div className="space-y-4 md:border-l md:border-linea md:pl-8">
              <dl className="grid grid-cols-3 gap-4 md:grid-cols-1 md:gap-3">
                {(
                  [
                    ["rojo", "Fugas"],
                    ["verde", "Bloqueadas"],
                    ["gris", "Sin probar"],
                  ] as const
                ).map(([estado, nombre]) => (
                  <div
                    key={estado}
                    className="flex flex-col-reverse gap-1 md:flex-row md:items-baseline md:justify-between"
                  >
                    <dt className="flex items-center gap-2 text-sm text-apagado">
                      <span
                        className={`size-2.5 shrink-0 rounded-full ${AGUJERO[estado]}`}
                        aria-hidden
                      />
                      {nombre}
                    </dt>
                    <dd className="font-mono text-2xl font-bold tabular-nums">
                      {filas.filter((f) => f.estado === estado).length}
                    </dd>
                  </div>
                ))}
              </dl>
              {previo && (
                <p className="text-sm text-apagado">
                  Antes: {previo.filter((f) => f.estado === "rojo").length} de{" "}
                  {previo.length} en rojo
                </p>
              )}
              {!corriendo && filas.length > 0 && (
                <button
                  type="button"
                  onClick={volverAAtacar}
                  className="pulsable ancho w-full rounded-md border border-texto px-5 py-3 font-mono font-bold hover:bg-texto hover:text-fondo"
                >
                  Volver a atacar
                </button>
              )}
            </div>
          </div>

          {lineas.length > 0 && (
            <Terminal lineas={lineas} corriendo={corriendo} />
          )}

          {tablas.length > 0 && (
            <div className="divide-y divide-linea rounded-lg border border-linea">
              <div className="hidden gap-4 px-5 py-3 text-xs text-apagado md:grid md:grid-cols-[9rem_repeat(4,1fr)]">
                <span>Tabla</span>
                {Object.entries(ATAQUES).map(([a, n]) => (
                  <span key={a}>
                    <span className="font-mono text-gris">{a}</span> {n}
                  </span>
                ))}
              </div>
              {tablas.map((t) => (
                <div
                  key={t}
                  className="aparece grid gap-3 px-5 py-5 md:grid-cols-[9rem_repeat(4,1fr)] md:gap-4"
                >
                  <p className="font-mono font-bold break-all">{t}</p>
                  {Object.entries(ATAQUES).map(([a, n]) => {
                    const f = celda(t, a);
                    const p = antes(t, a);
                    return (
                      <div
                        key={a}
                        className={`text-sm leading-snug ${f?.estado === "rojo" ? "text-texto" : "text-apagado"}`}
                      >
                        <p className="mb-1 text-xs text-gris md:hidden">
                          <span className="font-mono">{a}</span> {n}
                        </p>
                        {f ? (
                          <p className="flex gap-2">
                            <span aria-label={f.estado}>{ICONO[f.estado]}</span>
                            <span>
                              <Detalle texto={f.detalle} />
                              <Etiqueta s={f.severidad} />
                              {p && f && p.estado !== f.estado && (
                                <span className="mt-1 block font-mono text-xs text-gris">
                                  antes {ICONO[p.estado]}
                                </span>
                              )}
                            </span>
                          </p>
                        ) : (
                          <p className="text-gris">
                            {corriendo ? "…" : "No aplica"}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}

          {rojas.length > 0 && !corriendo && (
            <div className="space-y-5">
              <h2 className="text-2xl font-semibold">
                Cómo cerrar cada agujero
              </h2>
              <p className="max-w-2xl text-apagado">
                Copiá el SQL, corrélo en el SQL Editor de tu proyecto y volvé a
                atacar para confirmar que quedó en verde.
              </p>
              {rojas.map((f) => (
                <article
                  key={f.id}
                  className="rounded-lg border border-fuga/40 bg-panel p-5 sm:p-6"
                >
                  <h3 className="font-semibold">
                    <code className="font-mono text-fuga">{f.tabla}</code>{" "}
                    {ATAQUES[f.ataque]}
                    <Etiqueta s={f.severidad} />
                  </h3>
                  <p className="mt-3 text-sm font-semibold">Por qué pasa</p>
                  <p className="mt-1 max-w-2xl text-sm leading-relaxed text-apagado">
                    {POR_QUE[f.ataque]}
                  </p>
                  <div className="mt-4 overflow-hidden rounded-md border border-linea bg-fondo">
                    <div className="flex items-center justify-between border-b border-linea px-4 py-2">
                      <span className="text-xs text-apagado">
                        SQL del arreglo
                      </span>
                      <button
                        type="button"
                        onClick={() => copiar(f)}
                        className="pulsable rounded px-2 py-1 font-mono text-xs text-sellado hover:bg-linea"
                      >
                        {copiado === f.id ? "Copiado" : "Copiar"}
                      </button>
                    </div>
                    <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-texto">
                      {f.arreglo}
                    </pre>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
