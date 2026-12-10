import { NextResponse, type NextRequest } from "next/server";
import { aleatorio, API, callbackUri, challengeS256, COOKIE_FLUJO, oauthActivo, origenOAuth } from "@/lib/oauth";

export async function GET(req: NextRequest) {
  if (!oauthActivo()) return NextResponse.redirect(new URL("/", req.url));
  const origen = origenOAuth(req.nextUrl.origin);
  // La cookie del flujo tiene que quedar en el mismo dominio al que vuelve Supabase.
  if (req.nextUrl.origin !== origen) return NextResponse.redirect(`${origen}/api/auth/supabase/login`);

  const verifier = aleatorio();
  const state = aleatorio();
  const url = new URL(`${API}/v1/oauth/authorize`);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: process.env.SUPABASE_OAUTH_CLIENT_ID!,
    redirect_uri: callbackUri(origen),
    state,
    code_challenge: await challengeS256(verifier),
    code_challenge_method: "S256",
  }).toString();

  const res = NextResponse.redirect(url);
  res.cookies.set(COOKIE_FLUJO, JSON.stringify({ verifier, state }), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/api/auth/supabase",
    maxAge: 600,
  });
  return res;
}
