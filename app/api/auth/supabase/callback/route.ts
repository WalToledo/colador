import { NextResponse, type NextRequest } from "next/server";
import { API, callbackUri, COOKIE_FLUJO, COOKIE_TOKEN, oauthActivo, origenOAuth } from "@/lib/oauth";

export async function GET(req: NextRequest) {
  const volver = (error?: string) => {
    const res = NextResponse.redirect(new URL(error ? `/?oauth=${error}` : "/", req.url));
    res.cookies.delete({ name: COOKIE_FLUJO, path: "/api/auth/supabase" });
    return res;
  };
  if (!oauthActivo()) return volver();

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  let flujo: { verifier?: string; state?: string } = {};
  try {
    flujo = JSON.parse(req.cookies.get(COOKIE_FLUJO)?.value ?? "{}");
  } catch {}
  if (!code || !state || !flujo.verifier || flujo.state !== state) return volver("rechazado");

  const cred = Buffer.from(`${process.env.SUPABASE_OAUTH_CLIENT_ID}:${process.env.SUPABASE_OAUTH_CLIENT_SECRET}`).toString("base64");
  const r = await fetch(`${API}/v1/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json", Authorization: `Basic ${cred}` },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: callbackUri(origenOAuth(req.nextUrl.origin)),
      code_verifier: flujo.verifier,
    }),
  });
  if (!r.ok) return volver("token");
  const { access_token, expires_in } = (await r.json()) as { access_token?: string; expires_in?: number };
  if (!access_token) return volver("token");

  const res = volver();
  // Corta duración y httpOnly: el token nunca llega al JavaScript del navegador.
  res.cookies.set(COOKIE_TOKEN, access_token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: Math.min(expires_in ?? 3600, 3600),
  });
  return res;
}
