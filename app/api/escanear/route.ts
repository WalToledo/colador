import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { API, COOKIE_TOKEN, elegirClaves, REF } from "@/lib/oauth";
import { escanear, type ConArreglo } from "@/lib/motor";
import { urlValida } from "@/lib/reglas";

export const maxDuration = 300;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  let url = urlValida(String(body?.url ?? ""));
  let publica = String(body?.publica ?? "").trim();
  let secreta = String(body?.secreta ?? "").trim();

  // Con "Conectar con Supabase": el servidor pide las claves con el token OAuth; nunca salen del servidor.
  if (body?.ref !== undefined) {
    const ref = String(body.ref);
    if (!REF.test(ref)) return Response.json({ error: "Proyecto inválido." }, { status: 400 });
    const token = (await cookies()).get(COOKIE_TOKEN)?.value;
    if (!token) return Response.json({ error: "Tu sesión de Supabase venció. Conectá otra vez." }, { status: 401 });
    const r = await fetch(`${API}/v1/projects/${ref}/api-keys?reveal=true`, { headers: { Authorization: `Bearer ${token}` } });
    const claves = r.ok ? elegirClaves(await r.json()) : null;
    if (!claves) return Response.json({ error: "Supabase no me dio las claves de ese proyecto. Usá las claves manualmente." }, { status: 502 });
    ({ publica, secreta } = claves);
    url = `https://${ref}.supabase.co`;
  }
  // El navegador genera el scan_id para suscribirse a Realtime antes de que llegue el primer resultado.
  const scanId = String(body?.scanId ?? "");
  if (!url) return Response.json({ error: "La URL tiene que ser https://<ref>.supabase.co" }, { status: 400 });
  if (!publica || !secreta) return Response.json({ error: "Faltan las claves." }, { status: 400 });
  if (body?.confirmo !== true) return Response.json({ error: "Tenés que confirmar que el proyecto es tuyo." }, { status: 400 });
  if (!UUID.test(scanId)) return Response.json({ error: "scan_id inválido." }, { status: 400 });

  const colador = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Un scan_id que ya tiene resultados no se reusa: nadie puede meter filas en el escaneo de otro.
  const usado = await colador.from("resultados").select("id", { count: "exact", head: true }).eq("scan_id", scanId);
  if (usado.error) return Response.json({ error: "La base de Colador no responde. Probá en unos minutos." }, { status: 503 });
  if (usado.count) return Response.json({ error: "scan_id inválido." }, { status: 400 });

  // `resultados` no se puede leer desde el navegador: cada fila se manda por Broadcast al canal del
  // escaneo, que solo conoce quien lo inició. La respuesta trae todas las filas por si se perdió alguna.
  const canal = colador.channel(`scan:${scanId}`);
  const filas: unknown[] = [];
  const guardar = async (r: ConArreglo) => {
    const { data, error } = await colador
      .from("resultados")
      .insert({ scan_id: scanId, ...r })
      .select("id, tabla, ataque, estado, detalle, arreglo, severidad")
      .single();
    if (error) throw new Error("No pude guardar un resultado.");
    filas.push(data);
    await canal.httpSend("resultado", data).catch(() => {});
  };

  try {
    const intento = async (tabla: string, ataque: string) => {
      await canal.httpSend("intento", { tabla, ataque }).catch(() => {});
    };
    await escanear({ url, publica, secreta }, guardar, intento);
    return Response.json({ scanId, filas });
  } catch (e) {
    // Solo el mensaje propio: nunca se loguean ni devuelven las claves.
    return Response.json({ scanId, filas, error: e instanceof Error ? e.message : "Falló el escaneo." }, { status: 502 });
  } finally {
    colador.removeChannel(canal);
  }
}
