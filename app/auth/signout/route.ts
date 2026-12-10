import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, cookieOpts } from "@/lib/session";

export async function GET(request: NextRequest) {
  const url = new URL("/login", request.url);
  // « out » : la page de connexion efface aussi le jeton gardé dans le navigateur
  url.searchParams.set(request.nextUrl.searchParams.has("inactif") ? "inactif" : "out", "1");
  const res = NextResponse.redirect(url, 303);
  res.cookies.set(SESSION_COOKIE, "", { ...cookieOpts(), maxAge: 0 });
  return res;
}

export const POST = GET;
