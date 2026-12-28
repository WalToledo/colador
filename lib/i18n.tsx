"use client";

import { createContext, useContext, useEffect, useState } from "react";

export type Idioma = "en" | "es";

export const DIC = {
  en: {
    codigo: "Code on GitHub",
    titular: "The Advisor tells you if the door has a lock. Colador tries someone else's key.",
    bajada:
      "Paste your Supabase project's keys. Colador creates Beto, a test user, and tries to read and edit what isn't his. You see what leaks, live.",
    pruebas: [
      ["A1", "A stranger reads", "Without signing in, using the public key that ships in your frontend."],
      ["A2", "Beto reads other users' data", "Signed in as an ordinary user, he looks for rows that aren't his."],
      ["A3", "Beto edits other users' data", "He tries to write someone else's row, rewriting the same value."],
      ["A4", "Beto promotes himself", "He tries to change is_admin, role, plan or credits on his own row."],
    ],
    pie: "If AI writes your policies, someone has to attack them.",
    pieFeatures: "Supabase Auth, Postgres + RLS and Realtime.",
    ataques: { A1: "A stranger reads", A2: "Beto reads other users' data", A3: "Beto edits other users' data", A4: "Beto promotes himself" } as Record<string, string>,
    porQue: {
      A1: "The read policy lets in people who aren't signed in. The public key ships in your frontend: anyone can copy it and read this table.",
      A2: "The read policy checks that there is a session, not that the row belongs to whoever asks. Any signed-in user sees everyone's rows.",
      A3: "The update policy doesn't compare the row's owner with the user editing it. Any signed-in user can overwrite someone else's data.",
      A4: "RLS decides which rows can be edited, not which columns. If users can edit their row, they can also change its sensitive columns.",
    } as Record<string, string>,
    intento: {
      A1: (t: string) => `A stranger tries to read ${t}…`,
      A2: (t: string) => `Beto tries to read other users' rows in ${t}…`,
      A3: (t: string) => `Beto tries to edit someone else's row in ${t}…`,
      A4: (t: string) => `Beto tries to change sensitive columns in ${t}…`,
    } as Record<string, (t: string) => string>,
    severidad: { critico: "Critical", alto: "High", medio: "Medium" },
    conectar: "Connect Supabase",
    conectarAyuda: "You choose which projects to authorize. Colador fetches the keys on the server only while it attacks, and doesn't store them.",
    usarClaves: "Use keys manually",
    proyecto: "Project to attack",
    cargandoProyectos: "Loading your projects…",
    sinProyectos: "You didn't authorize any project",
    desconectar: "Disconnect",
    url: "Project URL",
    clavePublica: "Public key (anon or publishable)",
    claveSecreta: "Secret key (service_role or secret)",
    avisoClave: "The secret key proves the project is yours. It's used only during the scan and never stored. Recommended: test against a branch or a staging project.",
    confirmo: "I confirm this project is mine or I have permission to test it",
    atacar: "Attack my project",
    atacando: "Attacking…",
    escaneoCortado: "The scan stopped",
    esperando: "Waiting for the first result",
    enRojo: (n: number) => (n === 1 ? "check failed" : "checks failed"),
    criticos: (n: number) => `${n} ${n === 1 ? "leaks" : "leak"} personal data`,
    fugas: "Leaks",
    bloqueadas: "Blocked",
    sinProbar: "Not tested",
    antes: (r: number, t: number) => `Before: ${r} of ${t} failed`,
    volver: "Attack again",
    logEnCurso: "Attack in progress",
    log: "Attack log",
    logInicio: "Reading the table map and creating Beto, a test user",
    logBloqueado: "Blocked.",
    logCortado: "The scan stopped.",
    logListo: (r: number, t: number) => `Done: ${r} of ${t} failed. Beto has been deleted.`,
    tabla: "Table",
    noAplica: "Not applicable",
    antesCelda: "before",
    comoCerrar: "How to close each hole",
    comoCerrarAyuda: "Copy the SQL and run it in your project's SQL Editor, or copy the prompt and paste it into your AI agent (Cursor, Claude Code, Lovable…). Then attack again to confirm it turned green.",
    porQuePasa: "Why it happens",
    sqlArreglo: "Fix SQL",
    copiar: "Copy SQL",
    copiarPrompt: "Copy AI prompt",
    copiarPromptTodos: "Copy one AI prompt with every hole",
    copiado: "Copied",
    resultados: "Results",
    errores: {
      sinConexion: "Couldn't reach the Colador server. Check your connection and attack again.",
      proyectos: "Couldn't load your Supabase projects.",
      sesion: "Your Supabase session expired. Connect again.",
      rechazado: "Supabase didn't confirm the connection. Try connecting again.",
      token: "Supabase didn't grant access. Try connecting again or use your keys manually.",
      proyectoInvalido: "Invalid project.",
      sinClavesOAuth: "Supabase didn't return that project's keys. Use your keys manually.",
      url: "The URL must be https://<ref>.supabase.co",
      faltanClaves: "Both keys are required.",
      confirmar: "You have to confirm the project is yours.",
      scanId: "Invalid scan ID. Attack again.",
      baseCaida: "Colador's database isn't responding. Try again in a few minutes.",
      guardar: "Couldn't save a result. Attack again.",
      claveSecreta: "The secret key isn't valid for that project.",
      mapa: "Couldn't read the table map.",
      crearBeto: "Couldn't create the test user.",
      loginBeto: "Couldn't sign in with the public key.",
      borrarBeto: "Couldn't delete the test user (beto+…@colador.test). Delete it manually in Authentication → Users.",
      generico: "The scan failed.",
    } as Record<string, string>,
  },
  es: {
    codigo: "Código en GitHub",
    titular: "El Advisor te dice si la puerta tiene cerradura. Colador prueba con la llave de otro.",
    bajada:
      "Pegá las claves de tu proyecto de Supabase. Colador crea a Beto, un usuario de prueba, y trata de leer y editar lo que no es suyo. Ves en vivo qué se filtra.",
    pruebas: [
      ["A1", "Un desconocido lee", "Sin iniciar sesión, con la clave pública que viaja en tu frontend."],
      ["A2", "Beto lee datos de otros", "Logueado como un usuario cualquiera, busca filas que no son suyas."],
      ["A3", "Beto edita datos de otros", "Intenta escribir una fila ajena, reescribiendo el mismo valor."],
      ["A4", "Beto se sube de rango", "Prueba cambiarse is_admin, role, plan o credits en su propia fila."],
    ],
    pie: "Si la IA te escribe las políticas, alguien tiene que atacarlas para verificarlas.",
    pieFeatures: "Supabase Auth, Postgres + RLS y Realtime.",
    ataques: { A1: "Un desconocido lee", A2: "Beto lee datos de otros", A3: "Beto edita datos de otros", A4: "Beto se sube de rango" } as Record<string, string>,
    porQue: {
      A1: "La política de lectura deja pasar a quien no inició sesión. La clave pública viaja en tu frontend: cualquiera la copia y lee esta tabla.",
      A2: "La política de lectura chequea que haya una sesión, no que la fila sea de quien la pide. Cualquier usuario logueado ve las filas de todos.",
      A3: "La política de update no compara el dueño de la fila con quien edita. Cualquier usuario logueado puede pisar datos ajenos.",
      A4: "RLS decide qué filas se pueden editar, no qué columnas. Si el usuario puede editar su fila, también puede cambiarse las columnas sensibles.",
    } as Record<string, string>,
    intento: {
      A1: (t: string) => `Un desconocido intenta leer ${t}…`,
      A2: (t: string) => `Beto intenta leer filas de otros en ${t}…`,
      A3: (t: string) => `Beto intenta editar una fila ajena en ${t}…`,
      A4: (t: string) => `Beto intenta cambiarse columnas sensibles en ${t}…`,
    } as Record<string, (t: string) => string>,
    severidad: { critico: "Crítico", alto: "Alto", medio: "Medio" },
    conectar: "Conectar con Supabase",
    conectarAyuda: "Elegís qué proyectos autorizar. Colador pide las claves en el servidor solo mientras ataca y no las guarda.",
    usarClaves: "Usar claves manualmente",
    proyecto: "Proyecto a atacar",
    cargandoProyectos: "Cargando tus proyectos…",
    sinProyectos: "No autorizaste ningún proyecto",
    desconectar: "Desconectar",
    url: "URL del proyecto",
    clavePublica: "Clave pública (anon o publishable)",
    claveSecreta: "Clave secreta (service_role o secret)",
    avisoClave: "La clave secreta es la prueba de que el proyecto es tuyo. Se usa solo durante el escaneo y no se guarda. Recomendado: probá contra un branch o un proyecto de staging.",
    confirmo: "Confirmo que este proyecto es mío o tengo permiso para probarlo",
    atacar: "Atacar mi proyecto",
    atacando: "Atacando…",
    escaneoCortado: "El escaneo se cortó",
    esperando: "Esperando el primer resultado",
    enRojo: (n: number) => (n === 1 ? "prueba en rojo" : "pruebas en rojo"),
    criticos: (n: number) => `${n} ${n === 1 ? "filtra" : "filtran"} datos personales`,
    fugas: "Fugas",
    bloqueadas: "Bloqueadas",
    sinProbar: "Sin probar",
    antes: (r: number, t: number) => `Antes: ${r} de ${t} en rojo`,
    volver: "Volver a atacar",
    logEnCurso: "Ataque en curso",
    log: "Log del ataque",
    logInicio: "Leyendo el mapa de tablas y creando a Beto, un usuario de prueba",
    logBloqueado: "Bloqueado.",
    logCortado: "El escaneo se cortó.",
    logListo: (r: number, t: number) => `Listo: ${r} de ${t} en rojo. Beto ya fue borrado.`,
    tabla: "Tabla",
    noAplica: "No aplica",
    antesCelda: "antes",
    comoCerrar: "Cómo cerrar cada agujero",
    comoCerrarAyuda: "Copiá el SQL y corrélo en el SQL Editor de tu proyecto, o copiá el prompt y pegáselo a tu agente de IA (Cursor, Claude Code, Lovable…). Después volvé a atacar para confirmar que quedó en verde.",
    porQuePasa: "Por qué pasa",
    sqlArreglo: "SQL del arreglo",
    copiar: "Copiar SQL",
    copiarPrompt: "Copiar prompt para IA",
    copiarPromptTodos: "Copiar un prompt para IA con todos los agujeros",
    copiado: "Copiado",
    resultados: "Resultados",
    errores: {
      sinConexion: "No pude conectar con el servidor de Colador. Revisá tu conexión y volvé a atacar.",
      proyectos: "No pude traer tus proyectos de Supabase.",
      sesion: "Tu sesión de Supabase venció. Conectá otra vez.",
      rechazado: "Supabase no confirmó la conexión. Probá conectar otra vez.",
      token: "Supabase no entregó el acceso. Probá conectar otra vez o usá las claves manualmente.",
      proyectoInvalido: "Proyecto inválido.",
      sinClavesOAuth: "Supabase no me dio las claves de ese proyecto. Usá las claves manualmente.",
      url: "La URL tiene que ser https://<ref>.supabase.co",
      faltanClaves: "Faltan las claves.",
      confirmar: "Tenés que confirmar que el proyecto es tuyo.",
      scanId: "scan_id inválido. Volvé a atacar.",
      baseCaida: "La base de Colador no responde. Probá en unos minutos.",
      guardar: "No pude guardar un resultado. Volvé a atacar.",
      claveSecreta: "La clave secreta no es válida para ese proyecto.",
      mapa: "No pude leer el mapa de tablas.",
      crearBeto: "No pude crear el usuario de prueba.",
      loginBeto: "No pude iniciar sesión con la clave pública.",
      borrarBeto: "No pude borrar al usuario de prueba (beto+…@colador.test). Borralo a mano en Authentication → Users.",
      generico: "Falló el escaneo.",
    } as Record<string, string>,
  },
};

export type Textos = (typeof DIC)["en"];

// Los mensajes del servidor están en español: se reconocen por su comienzo.
const PREFIJOS: [string, string][] = [
  ["Conectá tu cuenta", "sesion"],
  ["Tu sesión de Supabase", "sesion"],
  ["Proyecto inválido", "proyectoInvalido"],
  ["Supabase no me dio", "sinClavesOAuth"],
  ["La URL tiene que ser", "url"],
  ["Faltan las claves", "faltanClaves"],
  ["Tenés que confirmar", "confirmar"],
  ["scan_id inválido", "scanId"],
  ["La base de Colador no responde", "baseCaida"],
  ["No pude guardar", "guardar"],
  ["La clave secreta no es válida", "claveSecreta"],
  ["No pude leer el mapa", "mapa"],
  ["No pude crear el usuario", "crearBeto"],
  ["No pude iniciar sesión", "loginBeto"],
  ["No pude borrar al usuario", "borrarBeto"],
];

export function codigoError(mensaje: string): string {
  if (mensaje in DIC.en.errores) return mensaje;
  return PREFIJOS.find(([p]) => mensaje.startsWith(p))?.[1] ?? "generico";
}

const DATOS_EN: Record<string, string> = {
  emails: "emails",
  teléfonos: "phone numbers",
  documentos: "ID numbers",
  direcciones: "addresses",
  "fechas de nacimiento": "birth dates",
  nombres: "names",
};

// El motor guarda `detalle` en español con plantillas fijas (lib/reglas.ts). En inglés se arma
// de nuevo a partir de ataque, estado y los datos que trae: cantidad, columnas y datos personales.
export function detalleEn(f: { tabla: string; ataque: string; estado: string; detalle: string }): string {
  const t = `\`${f.tabla}\``;
  const d = f.detalle;
  const m = d.match(/(\d+)( o más)? filas?/);
  const filas = m ? (m[2] ? `${m[1]} or more rows` : m[1] === "1" ? "1 row" : `${m[1]} rows`) : "rows";
  if (f.estado === "gris") {
    if (d.includes("no tiene filas de otros")) return `Couldn't test: ${t} has no rows from other users.`;
    if (d.includes("fila propia")) return `Couldn't test: Beto has no row of his own in ${t}.`;
    return `Couldn't test: ${d.replace(/^No se pudo probar: /, "")}`;
  }
  const verde = f.estado === "verde";
  switch (f.ataque) {
    case "A1":
      return verde ? `A stranger couldn't read anything from ${t}.` : `A stranger read ${filas} from ${t} without signing in. Is it public on purpose?`;
    case "A2": {
      if (verde) return `Beto couldn't read other users' rows in ${t}.`;
      const datos = d.match(/ con (.+?) de otros usuarios/)?.[1];
      const conDatos = datos ? ` with ${datos.split(/, | y /).map((x) => DATOS_EN[x] ?? x).join(", ")}` : "";
      return `Beto read ${filas}${conDatos} from other users in ${t}.`;
    }
    case "A3":
      return verde ? `Beto couldn't edit other users' rows in ${t}.` : `Beto can edit other users' rows in ${t} (tested by rewriting the same value).`;
    case "A4": {
      if (verde) return `Beto couldn't touch sensitive columns in ${t}.`;
      const cols = [...d.matchAll(/`([^`]+)`/g)].map((x) => x[1]).slice(0, -1);
      return `Beto can change ${cols.map((c) => `\`${c}\``).join(", ")} in ${t} (tested by rewriting the same value).`;
    }
  }
  return d;
}

const Ctx = createContext<{ idioma: Idioma; t: Textos; cambiar: (i: Idioma) => void }>({
  idioma: "en",
  t: DIC.en,
  cambiar: () => {},
});

export function ProveedorIdioma({ children }: { children: React.ReactNode }) {
  const [idioma, setIdioma] = useState<Idioma>("en");
  useEffect(() => {
    if (localStorage.getItem("colador-idioma") === "es") setIdioma("es");
  }, []);
  useEffect(() => {
    document.documentElement.lang = idioma;
  }, [idioma]);
  const cambiar = (i: Idioma) => {
    setIdioma(i);
    localStorage.setItem("colador-idioma", i);
  };
  return <Ctx.Provider value={{ idioma, t: DIC[idioma] as Textos, cambiar }}>{children}</Ctx.Provider>;
}

export const useIdioma = () => useContext(Ctx);

// Los comentarios del SQL del arreglo salen de plantillas fijas en español (sqlArreglo).
export function sqlEn(sql: string): string {
  return sql
    .replace("-- RLS decide qué filas, no qué columnas: se permite editar solo las columnas no sensibles.", "-- RLS decides which rows, not which columns: only non-sensitive columns stay editable.")
    .replace(/-- Borra las políticas de (select|update) actuales de (.+) y crea una que solo deja pasar al dueño\./g, "-- Drops the current $1 policies on $2 and creates one that only lets the owner through.")
    .replace('"colador: solo el dueño lee"', '"colador: only the owner reads"')
    .replace('"colador: solo el dueño edita"', '"colador: only the owner edits"')
    .replace(/-- Nadie sin sesión debería leer (.+)\./, "-- Nobody without a session should read $1.")
    .replace(/-- Si (.+) no tiene que ser pública:/, "-- If $1 shouldn't be public:")
    .replace("-- La tabla tiene nombres con caracteres especiales: armá el arreglo a mano.", "-- The table has names with special characters: write the fix by hand.")
    .replace(/-- (.+) no tiene columnas no sensibles para editar\./, "-- $1 has no non-sensitive columns to edit.");
}
