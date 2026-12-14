import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, ChevronLeft, FileText, Mail, MapPin, Pencil, Phone, Plus, type LucideIcon } from "lucide-react";
import { FotoRaster } from "@/components/auftrag/foto-raster";
import { KundeFormular } from "@/components/kunde/kunde-formular";
import { KundeWerkzeuge } from "@/components/kunde/kunde-werkzeuge";
import { Gruppe, KopfLink, LeereZeile, Zeile } from "@/components/liste";
import { PageHeader } from "@/components/page-header";
import { Initialen, Marke, type Ton } from "@/components/ton";
import { ANGEBOT_STATUS, angebotSummen, datumText, positionenLesen } from "@/lib/angebot/angebot";
import { centZuEuro, centZuEuroRund } from "@/lib/auftrag/geld";
import { auftragNummer, statusName } from "@/lib/auftrag/status";
import { prisma } from "@/lib/db";
import type { AuftragStatus } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Kunde" };

const DATUM = { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric" } as const;
const STATUS_TON: Record<AuftragStatus, Ton> = {
  ANFRAGE: "blau",
  ANGEBOT: "lila",
  PRODUKTION: "gold",
  VERSAND: "rot",
  ERLEDIGT: "gruen",
  ABGESAGT: "grau",
};

export default async function KundePage({ params, searchParams }: PageProps<"/kunden/[id]">) {
  const id = Number((await params).id);
  const suche = await searchParams;
  if (!Number.isInteger(id) || id < 1) notFound();
  const [k, andere] = await Promise.all([
    prisma.kunde.findUnique({
      where: { id },
      include: {
        auftraege: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            titel: true,
            status: true,
            preisCent: true,
            createdAt: true,
            angebote: { select: { id: true, nummer: true, datum: true, mwstSatz: true, positionen: true, status: true }, orderBy: { id: "desc" } },
            dateien: { where: { art: "FOTO" }, select: { id: true, name: true, createdAt: true }, orderBy: { createdAt: "desc" } },
          },
        },
      },
    }),
    prisma.kunde.findMany({ where: { id: { not: id } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  if (!k) notFound();

  const erledigt = k.auftraege.filter((a) => a.status === "ERLEDIGT");
  const umsatz = erledigt.reduce((s, a) => s + (a.preisCent ?? 0), 0);
  const angebote = k.auftraege.flatMap((a) => a.angebote);
  const fotos = k.auftraege
    .flatMap((a) => a.dateien.map((d) => ({ ...d, auftrag: { id: a.id, titel: a.titel, kunde: k.name } })))
    .sort((x, y) => y.createdAt.getTime() - x.createdAt.getTime());
  const ersterAuftrag = k.auftraege.at(-1)?.createdAt ?? k.createdAt;
  const kacheln = [
    { name: "Umsatz", wert: centZuEuroRund(umsatz) },
    { name: "Aufträge", wert: String(k.auftraege.length) },
    { name: "Ø je Auftrag", wert: erledigt.length ? centZuEuroRund(umsatz / erledigt.length) : "–" },
    { name: "Kunde seit", wert: ersterAuftrag.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", month: "short", year: "numeric" }) },
  ];
  const telefon = k.telefon?.replace(/[^\d+]/g, "");
  const karte = k.anschrift ? `https://maps.apple.com/?q=${encodeURIComponent(k.anschrift.replace(/\s*\n\s*/g, ", "))}` : null;

  return (
    <>
      <PageHeader title="">
        <KopfLink href="/kunden">
          <span className="-ml-2 inline-flex items-center">
            <ChevronLeft className="size-6" strokeWidth={2.4} />
            Kunden
          </span>
        </KopfLink>
        <span className="flex-1" />
      </PageHeader>

      {/* Kopf wie in der Kontakte-App */}
      <div className="-mt-6 mb-6 flex flex-col items-center text-center">
        <Initialen name={k.name} className="size-24 text-3xl" />
        <h1 className="mt-3 text-[28px] leading-tight font-bold tracking-tight break-words">{k.name}</h1>
        {k.ansprechpartner && <p className="text-[17px] text-muted-foreground">{k.ansprechpartner}</p>}
        <nav className="mt-4 grid w-full max-w-md grid-cols-4 gap-2" aria-label="Aktionen">
          <Aktion href={`/auftraege/neu?kunde=${k.id}`} icon={Plus} label="Auftrag" />
          <Aktion href={k.email ? `/mails/neu?an=${encodeURIComponent(k.email)}` : null} icon={Mail} label="Mail" />
          <Aktion href={telefon ? `tel:${telefon}` : null} icon={Phone} label="Anrufen" extern />
          <Aktion href={karte} icon={MapPin} label="Karte" extern />
        </nav>
      </div>

      {suche.zusammengefuehrt && (
        <p role="status" className="mb-5 flex items-center gap-2 rounded-xl bg-ton-gruen/12 px-3 py-2.5 text-sm text-ton-gruen">
          <CheckCircle2 className="size-4 shrink-0" /> Zusammengeführt – alle Aufträge stehen jetzt hier.
        </p>
      )}

      <div className="mb-7 grid grid-cols-2 gap-2 md:grid-cols-4">
        {kacheln.map((kachel) => (
          <div key={kachel.name} className="rounded-xl bg-card px-4 py-3">
            <p className="text-[13px] text-muted-foreground">{kachel.name}</p>
            <p className="mt-0.5 text-[20px] font-semibold tabular-nums">{kachel.wert}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-x-8 lg:grid-cols-2">
        <div>
          <Gruppe titel="Kontakt">
            {k.email && <KontaktZeile href={`/mails/neu?an=${encodeURIComponent(k.email)}`} titel={k.email} unter="E-Mail" />}
            {k.telefon && <KontaktZeile href={`tel:${telefon}`} titel={k.telefon} unter="Telefon" />}
            {k.anschrift && <KontaktZeile href={karte} titel={<span className="whitespace-pre-line">{k.anschrift}</span>} unter="Anschrift" />}
            {k.notizen && <KontaktZeile titel={<span className="whitespace-pre-line text-[15px]">{k.notizen}</span>} unter="Notizen" />}
            {!k.email && !k.telefon && !k.anschrift && !k.notizen && <LeereZeile>Noch keine Kontaktdaten – unten unter „Bearbeiten“ eintragen.</LeereZeile>}
          </Gruppe>

          <details className="group mb-7">
            <summary className="mb-2 flex cursor-pointer list-none items-center gap-1 px-4 text-[17px] text-brand hover:opacity-80">
              <Pencil className="size-4" /> Kontakt bearbeiten
            </summary>
            <div className="rounded-xl bg-card p-4">
              <KundeFormular
                werte={{
                  id: k.id,
                  name: k.name,
                  ansprechpartner: k.ansprechpartner ?? "",
                  email: k.email ?? "",
                  telefon: k.telefon ?? "",
                  anschrift: k.anschrift ?? "",
                  notizen: k.notizen ?? "",
                }}
              />
            </div>
          </details>
        </div>

        <div>
          <Gruppe titel={`Aufträge (${k.auftraege.length})`}>
            {k.auftraege.length === 0 ? (
              <LeereZeile>Noch keine Aufträge.</LeereZeile>
            ) : (
              k.auftraege.map((a) => (
                <Zeile
                  key={a.id}
                  href={`/auftraege/${a.id}`}
                  titel={
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate">{a.titel}</span>
                      <Marke ton={STATUS_TON[a.status]}>{statusName(a.status)}</Marke>
                    </span>
                  }
                  unter={`${auftragNummer(a.id)} · ${a.createdAt.toLocaleDateString("de-DE", DATUM)}`}
                  wert={a.preisCent !== null ? centZuEuroRund(a.preisCent) : "–"}
                />
              ))
            )}
          </Gruppe>

          {angebote.length > 0 && (
            <Gruppe titel="Angebote">
              {angebote.map((a) => (
                <Zeile
                  key={a.id}
                  href={`/angebote/${a.id}`}
                  links={<FileText className="size-[22px] shrink-0 text-brand" strokeWidth={1.9} />}
                  titel={
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate">{a.nummer}</span>
                      <Marke ton={ANGEBOT_STATUS[a.status].ton}>{ANGEBOT_STATUS[a.status].name}</Marke>
                    </span>
                  }
                  unter={datumText(a.datum)}
                  wert={centZuEuro(angebotSummen(positionenLesen(a.positionen), a.mwstSatz).brutto)}
                />
              ))}
            </Gruppe>
          )}

          {fotos.length > 0 && (
            <section className="mb-7">
              <h2 className="px-4 pb-1.5 text-[13px] tracking-wide text-muted-foreground uppercase">Fotos ({fotos.length})</h2>
              <FotoRaster fotos={fotos.slice(0, 8)} ohneKunde />
              {fotos.length > 8 && (
                <Link href={`/galerie?q=${encodeURIComponent(k.name)}`} className="mt-2 inline-block px-4 text-[15px] text-brand hover:opacity-80">
                  Alle {fotos.length} Fotos in der Galerie
                </Link>
              )}
            </section>
          )}
        </div>
      </div>

      <KundeWerkzeuge id={k.id} name={k.name} auftraege={k.auftraege.length} andere={andere} />
    </>
  );
}

/** Runder Aktionsknopf wie in der Kontakte-App; ohne Ziel ausgegraut. */
function Aktion({ href, icon: Icon, label, extern }: { href: string | null; icon: LucideIcon; label: string; extern?: boolean }) {
  const klasse = "flex flex-col items-center gap-1 rounded-xl bg-card px-1 py-2.5 text-[12px] font-medium";
  const inhalt = (
    <>
      <Icon className="size-5" strokeWidth={2} />
      <span className="truncate">{label}</span>
    </>
  );
  if (!href) return <span className={`${klasse} text-muted-foreground/50`} aria-disabled="true">{inhalt}</span>;
  return extern ? (
    <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener" className={`${klasse} text-brand hover:opacity-85`}>
      {inhalt}
    </a>
  ) : (
    <Link href={href} className={`${klasse} text-brand hover:opacity-85`}>
      {inhalt}
    </Link>
  );
}

/** Kontaktzeile wie in der Kontakte-App: kleine Beschriftung oben, Wert darunter (antippbar in Akzentfarbe). */
function KontaktZeile({ href, titel, unter }: { href?: string | null; titel: React.ReactNode; unter: string }) {
  const inhalt = (
    <span className="trenner min-w-0 flex-1 border-border py-2.5 pr-4">
      <span className="block text-[13px] text-muted-foreground">{unter}</span>
      <span className={`block break-words ${href ? "text-brand" : ""}`}>{titel}</span>
    </span>
  );
  const klasse = "flex min-h-11 items-center pl-4 text-[17px] leading-snug";
  if (!href) return <li className={klasse}>{inhalt}</li>;
  return (
    <li>
      {href.startsWith("/") ? (
        <Link href={href} className={`${klasse} transition-colors hover:bg-muted/60 active:bg-muted`}>
          {inhalt}
        </Link>
      ) : (
        <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener" className={`${klasse} transition-colors hover:bg-muted/60 active:bg-muted`}>
          {inhalt}
        </a>
      )}
    </li>
  );
}
