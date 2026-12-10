import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_TOKEN } from "@/lib/oauth";

// Borra el token OAuth y vuelve a la página: aparece otra vez "Conectar con Supabase".
export async function POST(req: NextRequest) {
  const res = NextResponse.redirect(new URL("/", req.url), 303);
  res.cookies.delete({ name: COOKIE_TOKEN, path: "/" });
  return res;
}
