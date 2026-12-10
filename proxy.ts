import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "orbit_session2"; // même nom que lib/session.ts
const SESSION_HEADER = "x-orbit-session"; // session de secours (navigateur en jeu)

/** Filtre rapide : sans cookie de session, retour à la connexion. La vérification complète se fait côté serveur. */
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  // La tablette publique a ses propres comptes clients
  const isPublic = path.startsWith("/login") || path.startsWith("/setup") || path.startsWith("/auth/") || path === "/tablette" || path.startsWith("/tablette/");
  if (!isPublic && !request.cookies.has(SESSION_COOKIE) && !request.headers.has(SESSION_HEADER)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    // Pour revenir sur la même page une fois la session reprise
    if (path !== "/") url.searchParams.set("next", path + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|products/|brand/|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)"],
};
