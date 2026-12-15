import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Schnelle Vorab-Prüfung: ohne Sitzungs-Cookie direkt zum Login.
// Die echte Prüfung (gültige Sitzung, Zwei-Faktor) macht requireUser() auf jeder Seite.
// api/auftraege ist ausgenommen, weil der Proxy sonst große Uploads (> 10 MB) abschneidet –
// die Routen dort prüfen die Anmeldung selbst. f/ und api/f/ sind die öffentlichen Freigabe-Links
// für Kunden (nur mit geheimem Code, zeigen nur die gewählte Vorschau). Manifest, App-Symbol
// (icon-app) und sw.js (Push) muss das Handy auch ohne Anmeldung laden können. api/diagnose
// prüft selbst einen eigenen Schlüssel (DIAGNOSE_TOKEN).
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!login|api/auth|api/auftraege|api/diagnose|api/f/|f/|_next/static|_next/image|favicon.ico|icon|apple-icon|manifest|sw\\.js).*)"],
};
