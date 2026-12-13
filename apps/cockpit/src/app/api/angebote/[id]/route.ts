import { angebotAlsPdf } from "@/lib/angebot/pdf";
import { getSession } from "@/lib/session";

/** Angebot als PDF – nur für den angemeldeten Nutzer. ?download=1 speichert statt anzuzeigen. */
export async function GET(request: Request, { params }: RouteContext<"/api/angebote/[id]">) {
  const session = await getSession();
  if (!session?.user.twoFactorEnabled) return new Response("Nicht angemeldet", { status: 401 });

  const id = Number((await params).id);
  const pdf = Number.isInteger(id) && id > 0 ? await angebotAlsPdf(id) : null;
  if (!pdf) return new Response("Nicht gefunden", { status: 404 });

  const art = new URL(request.url).searchParams.has("download") ? "attachment" : "inline";
  return new Response(Buffer.from(pdf.inhalt), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${art}; filename="${pdf.name}"; filename*=UTF-8''${encodeURIComponent(pdf.name)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
