import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db";
import { lexwareEingerichtet } from "@/lib/lexware/client";
import { hauptOrdner } from "@/lib/mail/imap";
import { pushEingerichtet } from "@/lib/push/senden";
import { jobStand } from "@/lib/worker/status";

// Technischer Zustand für die Fehlersuche (Claude, aus der Cloud): Jobs, erkannte Ordner,
// KI-Zähler. Bewusst ohne Mailtexte, Betreffs, Absender oder Kundendaten – die bleiben auf dem
// Server. Nur mit DIAGNOSE_TOKEN (infra/.env) im Header „Authorization: Bearer …“; ohne
// eingerichteten Schlüssel gibt es die Adresse nicht. Nur lesend.

export const dynamic = "force-dynamic";

function erlaubt(request: Request) {
  const soll = process.env.DIAGNOSE_TOKEN?.trim();
  if (!soll || soll.length < 32) return false;
  const ist = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  const a = Buffer.from(ist);
  const b = Buffer.from(soll);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function sicher<T>(fn: () => Promise<T>): Promise<T | { fehler: string }> {
  try {
    return await fn();
  } catch (f) {
    return { fehler: f instanceof Error ? f.message : String(f) };
  }
}

export async function GET(request: Request) {
  if (!erlaubt(request)) return new Response("Not found", { status: 404 });
  const tag = new Date(Date.now() - 86_400_000);

  const [jobs, ordner, ki, letzte] = await Promise.all([
    sicher(jobStand),
    sicher(async () => {
      const h = await hauptOrdner();
      return { nummern: h.nr, basis: h.basis, makito: h.makito ?? null, trenner: h.trenner, fehlend: [1, 2, 3, 4, 6, 7].filter((n) => !h.nr[n]) };
    }),
    sicher(async () => {
      const [mensch24h, system24h, status, fehler24h] = await Promise.all([
        prisma.mailAnalyse.count({ where: { createdAt: { gte: tag }, automatisch: false } }),
        prisma.mailAnalyse.count({ where: { createdAt: { gte: tag }, automatisch: true } }),
        prisma.mailAnalyse.groupBy({ by: ["status"], _count: true }),
        prisma.mailAnalyse.count({ where: { createdAt: { gte: tag }, zusammenfassung: { startsWith: "Claude konnte diese Mail nicht auswerten" } } }),
      ]);
      return {
        modell: process.env.KI_MODELL?.trim() || "(Standard)",
        maxProTag: process.env.KI_MAX_PRO_TAG?.trim() || "(Standard 200)",
        geprueft24h: { mensch: mensch24h, system: system24h, nichtAuswertbar: fehler24h },
        status: Object.fromEntries(status.map((s) => [s.status, s._count])),
      };
    }),
    // Die letzten Prüfungen – nur Technik, ohne Betreff/Absender
    sicher(() =>
      prisma.mailAnalyse.findMany({
        orderBy: { createdAt: "desc" },
        take: 15,
        select: { createdAt: true, datum: true, status: true, istAnfrage: true, automatisch: true, ordner: true, zielOrdner: true, zielSicher: true, modell: true },
      }),
    ),
  ]);

  return Response.json(
    {
      zeit: new Date().toISOString(),
      laeuftSeit: new Date(Date.now() - process.uptime() * 1000).toISOString(),
      eingerichtet: {
        postfach: !!process.env.MAIL_USER && !!process.env.MAIL_PASSWORD,
        lexware: lexwareEingerichtet(),
        push: pushEingerichtet(),
        kalender: !!process.env.RADICALE_PASSWORD,
      },
      jobs,
      ordner,
      ki,
      letztePruefungen: letzte,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
