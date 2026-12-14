import type { Metadata } from "next";
import Link from "next/link";
import { FirmaFormular } from "@/components/angebot/firma-formular";
import { pushGeraetEntfernen } from "@/app/(cockpit)/einstellungen/push-actions";
import { Gruppe, LeereZeile, Zeile } from "@/components/liste";
import { PageHeader } from "@/components/page-header";
import { PushSchalter } from "@/components/push/push-schalter";
import { KalkulationFormular } from "@/components/preis/kalkulation-formular";
import { firmendatenLaden } from "@/lib/angebot/firma";
import { prisma } from "@/lib/db";
import { kurzDatum } from "@/lib/mail/format";
import { kalkulationLaden } from "@/lib/preis/kalkulation-laden";
import { ARTEN, oeffentlicherSchluessel } from "@/lib/push/senden";

export const metadata: Metadata = { title: "Einstellungen" };

export default async function EinstellungenPage() {
  const [firma, kalk, geraete, zuletzt] = await Promise.all([
    firmendatenLaden(),
    kalkulationLaden(),
    prisma.pushAbo.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, geraet: true, createdAt: true } }),
    prisma.pushHinweis.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
  ]);
  const schluessel = oeffentlicherSchluessel();
  return (
    <>
      <PageHeader title="Einstellungen" description="Mitteilungen, Firmendaten für die Angebote und dein Stundensatz für den Preisrechner" />
      <p className="-mt-3 mb-6 text-sm">
        <Link href="/preise" className="text-muted-foreground underline underline-offset-2 hover:text-foreground">
          Preisliste und Mengenrabatte bearbeiten →
        </Link>
      </p>
      <Gruppe
        titel="Mitteilungen"
        fuss="Hinweise bei neuen Anfragen, Paketen, Deadlines (morgens) und Gravurfreigaben. Nachts zwischen 22 und 7 Uhr kommt nichts."
      >
        {schluessel ? (
          <PushSchalter schluessel={schluessel} arten={ARTEN} />
        ) : (
          <LeereZeile>Auf dem Server noch nicht eingerichtet – Anleitung: docs/push.md.</LeereZeile>
        )}
      </Gruppe>
      {geraete.length > 0 && (
        <Gruppe titel="Geräte mit Mitteilungen">
          {geraete.map((g) => (
            <li key={g.id} className="flex min-h-11 items-center pl-4 text-[17px]">
              <span className="trenner flex min-h-11 flex-1 items-center gap-2 border-border py-2.5 pr-4">
                <span className="min-w-0 flex-1">
                  <span className="block">{g.geraet}</span>
                  <span className="block text-[13px] text-muted-foreground">seit {kurzDatum(g.createdAt)}</span>
                </span>
                <form action={pushGeraetEntfernen}>
                  <input type="hidden" name="id" value={g.id} />
                  <button type="submit" className="text-[15px] text-ton-rot hover:opacity-80">
                    Entfernen
                  </button>
                </form>
              </span>
            </li>
          ))}
        </Gruppe>
      )}
      {zuletzt.length > 0 && (
        <Gruppe titel="Zuletzt geschickt">
          {zuletzt.map((h) => (
            <Zeile key={h.id} titel={h.titel} unter={h.text} wert={kurzDatum(h.createdAt)} />
          ))}
        </Gruppe>
      )}

      <FirmaFormular werte={firma} />
      <div className="mt-8">
        <KalkulationFormular werte={kalk} />
      </div>
    </>
  );
}
