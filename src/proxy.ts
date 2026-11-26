import { NextResponse, type NextRequest } from "next/server";

// Schnelle Vorprüfung: ohne Session-Cookie direkt zum Login.
// Die eigentliche Prüfung (gültige Session, Firmenmitgliedschaft) passiert serverseitig
// in requireUser()/requireMembership() bei jedem Datenzugriff.
const PUBLIC = ["/login", "/registrieren"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.has("session");
  if (!hasSession && !PUBLIC.includes(pathname)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|ico|webmanifest)$).*)"],
};
