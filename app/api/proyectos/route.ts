import { cookies } from "next/headers";
import { API, COOKIE_TOKEN } from "@/lib/oauth";

// Proyectos que el usuario autorizó en el OAuth. Solo ref y nombre.
export async function GET() {
  const token = (await cookies()).get(COOKIE_TOKEN)?.value;
  if (!token) return Response.json({ error: "Conectá tu cuenta de Supabase otra vez." }, { status: 401 });
  const r = await fetch(`${API}/v1/projects`, { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) return Response.json({ error: "Tu sesión de Supabase venció. Conectá otra vez." }, { status: 401 });
  const lista = (await r.json()) as { ref: string; name: string }[];
  return Response.json(lista.map(({ ref, name }) => ({ ref, name })));
}
