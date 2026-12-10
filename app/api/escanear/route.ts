import { createClient } from "@supabase/supabase-js";
import { escanear } from "@/lib/motor";
import { urlValida, type Resultado } from "@/lib/reglas";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const url = urlValida(String(body?.url ?? ""));
  const publica = String(body?.publica ?? "").trim();
  const secreta = String(body?.secreta ?? "").trim();
  // El navegador genera el scan_id para suscribirse a Realtime antes de que llegue el primer resultado.
  const scanId = String(body?.scanId ?? "");
  if (!url) return Response.json({ error: "La URL tiene que ser https://<ref>.supabase.co" }, { status: 400 });
  if (!publica || !secreta) return Response.json({ error: "Faltan las claves." }, { status: 400 });
  if (body?.confirmo !== true) return Response.json({ error: "Tenés que confirmar que el proyecto es tuyo." }, { status: 400 });
  if (!UUID.test(scanId)) return Response.json({ error: "scan_id inválido." }, { status: 400 });

  const colador = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const guardar = async (r: Resultado) => {
    const { error } = await colador.from("resultados").insert({ scan_id: scanId, ...r });
    if (error) throw new Error("No pude guardar un resultado.");
  };

  try {
    await escanear({ url, publica, secreta }, guardar);
    return Response.json({ scanId });
  } catch (e) {
    // Solo el mensaje propio: nunca se loguean ni devuelven las claves.
    return Response.json({ scanId, error: e instanceof Error ? e.message : "Falló el escaneo." }, { status: 502 });
  }
}
