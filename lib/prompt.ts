// Prompt para pegarle a un agente de IA con los agujeros que encontró Colador.
// Lleva solo nombres de tablas y columnas: nunca claves ni datos de la base.

export type Agujero = {
  tabla: string;
  ataque: string; // nombre del ataque ya traducido
  severidad: string | null; // etiqueta ya traducida
  detalle: string;
  porQue: string;
  sql: string;
};

const TEXTOS = {
  es: {
    intro: (n: number) =>
      `Colador (https://colador-rls.vercel.app) atacó mi proyecto de Supabase como lo haría un usuario cualquiera de mi app y encontró ${n === 1 ? "este agujero" : `estos ${n} agujeros`} de seguridad en RLS:`,
    paso: "Qué pasó",
    porQue: "Por qué pasa",
    sql: "SQL sugerido (punto de partida: no lo apliques sin revisarlo)",
    pedido: "Qué te pido:",
    pasos: [
      "Antes de cambiar nada, revisá las políticas RLS y los GRANT actuales de cada tabla mencionada.",
      "Escribí el arreglo como una migración nueva (por ejemplo en supabase/migrations). No lo corras directo contra producción.",
      "Adaptá el SQL sugerido a cómo usa estas tablas mi app: cada usuario tiene que poder seguir haciendo lo que hace hoy con sus propios datos.",
      "Explicame en pocas líneas qué cambiaste y por qué.",
      "Cuando la migración esté aplicada, recordame volver a atacar con Colador para confirmar que todo quedó en verde.",
    ],
  },
  en: {
    intro: (n: number) =>
      `Colador (https://colador-rls.vercel.app) attacked my Supabase project the way any user of my app could, and found ${n === 1 ? "this RLS security hole" : `these ${n} RLS security holes`}:`,
    paso: "What happened",
    porQue: "Why it happens",
    sql: "Suggested SQL (a starting point: don't apply it without reviewing it)",
    pedido: "What I need from you:",
    pasos: [
      "Before changing anything, review the current RLS policies and GRANTs of each table mentioned.",
      "Write the fix as a new migration (for example in supabase/migrations). Don't run it directly against production.",
      "Adapt the suggested SQL to how my app uses these tables: every user must still be able to do what they do today with their own data.",
      "Explain in a few lines what you changed and why.",
      "Once the migration is applied, remind me to attack again with Colador to confirm everything turned green.",
    ],
  },
};

export function promptIA(agujeros: Agujero[], idioma: "es" | "en"): string {
  const x = TEXTOS[idioma];
  const bloques = agujeros.map((a, i) =>
    [
      `## ${i + 1}. \`${a.tabla}\`: ${a.ataque}${a.severidad ? ` (${a.severidad})` : ""}`,
      `${x.paso}: ${a.detalle}`,
      `${x.porQue}: ${a.porQue}`,
      `${x.sql}:`,
      "```sql",
      a.sql,
      "```",
    ].join("\n"),
  );
  const pasos = x.pasos.map((p, i) => `${i + 1}. ${p}`).join("\n");
  return [x.intro(agujeros.length), ...bloques, `${x.pedido}\n${pasos}`].join("\n\n");
}
