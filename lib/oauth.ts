// Login con Supabase (OAuth de la Management API). El token vive solo en una cookie httpOnly.

export const API = "https://api.supabase.com";
export const COOKIE_TOKEN = "colador_sb_token";
export const COOKIE_FLUJO = "colador_sb_oauth";
// shortcut: un solo dominio de producción registrado en la OAuth App; sumar otros si se agregan redirect URIs.
export const PRODUCCION = "https://colador-rls.vercel.app";

export function oauthActivo(): boolean {
  return Boolean(process.env.SUPABASE_OAUTH_CLIENT_ID && process.env.SUPABASE_OAUTH_CLIENT_SECRET);
}

// Origen al que vuelve Supabase: tiene que ser exactamente una de las redirect URIs registradas.
export function origenOAuth(origin: string): string {
  return new URL(origin).hostname === "localhost" ? "http://localhost:3000" : PRODUCCION;
}

export const callbackUri = (origen: string) => `${origen}/api/auth/supabase/callback`;

const b64url = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64url");

export function aleatorio(): string {
  return b64url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function challengeS256(verifier: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}

// Elige las claves de la respuesta de /v1/projects/{ref}/api-keys: primero las nuevas, después las legacy.
type Clave = { name?: string; type?: string; api_key?: string | null };
export function elegirClaves(resp: unknown): { publica: string; secreta: string } | null {
  const lista: Clave[] = Array.isArray(resp) ? resp : ((resp as { api_keys?: Clave[] })?.api_keys ?? []);
  const buscar = (...pruebas: ((c: Clave) => boolean)[]) => {
    for (const p of pruebas) {
      const c = lista.find((k) => p(k) && k.api_key);
      if (c) return c.api_key!;
    }
    return null;
  };
  const publica = buscar((c) => c.type === "publishable", (c) => c.name === "anon");
  const secreta = buscar((c) => c.type === "secret", (c) => c.name === "service_role");
  return publica && secreta ? { publica, secreta } : null;
}

export const REF = /^[a-z]{20}$/;
