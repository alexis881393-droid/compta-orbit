import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "orbit_session";

/** Filtre rapide : sans cookie de session, retour à la connexion. La vérification complète se fait côté serveur. */
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const isPublic = path.startsWith("/login") || path.startsWith("/setup") || path.startsWith("/auth/");
  if (!isPublic && !request.cookies.has(SESSION_COOKIE)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|products/|brand/|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)"],
};
