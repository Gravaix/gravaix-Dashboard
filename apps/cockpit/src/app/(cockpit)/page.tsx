import Link from "next/link";
import { Suspense } from "react";
import { Gruppe, LeereZeile, PlusKnopf, Zeile } from "@/components/liste";
import { PageHeader } from "@/components/page-header";
import { DienstMarke } from "@/components/sendung/dienst-marke";
import { Initialen } from "@/components/ton";
import { terminLink } from "@/components/kalender/ansichten";
import { centZuEuroRund } from "@/lib/auftrag/geld";
import { ABGESCHLOSSEN } from "@/lib/auftrag/status";
import { prisma } from "@/lib/db";
import { kalenderInfo } from "@/lib/kalender/liste";
import { termineLaden } from "@/lib/kalender/termine";
import { berlinZuDate, heute, tagName, tagPlus, zeitVon } from "@/lib/kalender/zeit";
import { neueAnfragen } from "@/lib/mail/imap";
import { kiAktiv } from "@/lib/worker/status";
import { tagesplan, type Punkt } from "@/lib/tagesplan";
import { requireUser } from "@/lib/session";
import { MONATE, stichtag, umsatzJahr } from "@/lib/ziele/umsatz";
import { dienstName, STATUS_TEXT, tagText } from "@/lib/sendung/anzeige";
import { offenePakete, vermutlichDa } from "@/lib/sendung/liste";

// „Heute“: oben drei Zahlen, darunter nur das, was zu tun ist – dringend zuerst.
// Jeder Teil lädt für sich: fällt das Postfach oder der Kalender aus, bleibt der Rest sichtbar.

/** So viele „Als Nächstes“-Punkte sofort, der Rest hinter „Alle anzeigen“. */
const SOFORT = 5;

function Kachel({ href, zahl, text }: { href: string; zahl: React.ReactNode; text: string }) {
  return (
    <Link href={href} className="min-w-0 rounded-xl bg-card px-3 py-2.5 transition-colors hover:bg-card/70">
      <span className="block truncate text-[22px] font-bold tracking-tight tabular-nums">{zahl}</span>
      <span className="block text-[13px] leading-tight text-muted-foreground">{text}</span>
    </Link>
  );
}

async function AuftraegeKachel() {
  const anzahl = await prisma.auftrag.count({ where: { status: { notIn: ABGESCHLOSSEN } } });
  return <Kachel href="/auftraege" zahl={anzahl} text={anzahl === 1 ? "Auftrag offen" : "Aufträge offen"} />;
}

async function AnfragenKachel() {
  // Mit KI: von der KI erkannte Anfragen ohne Auftrag. Ohne KI: nur ungelesene Mails.
  if (await kiAktiv()) {
    const anzahl = await prisma.mailAnalyse.count({ where: { status: "NEU" } });
    return <Kachel href="/mails/anfragen" zahl={anzahl} text={anzahl === 1 ? "neue Anfrage" : "neue Anfragen"} />;
  }
  const anzahl = await neueAnfragen(0).then(
    (d) => d.anzahl,
    () => null,
  );
  if (anzahl === null) return <Kachel href="/mails" zahl="–" text="Postfach nicht erreichbar" />;
  return <Kachel href="/mails" zahl={anzahl} text={anzahl === 1 ? "ungelesene Mail" : "ungelesene Mails"} />;
}

async function UmsatzKachel() {
  const t = stichtag();
  const monate = await umsatzJahr(t.jahr);
  return <Kachel href="/ziele" zahl={centZuEuroRund(monate[t.monat - 1].istCent)} text={`Umsatz ${MONATE[t.monat - 1]}`} />;
}

/** „Deadline morgen: Holzschilder (Praxis Dr. Lenz)“ → Titel und grauer Untertext. */
function teilen(text: string) {
  const i = text.indexOf(": ");
  return i > 0 ? { titel: text.slice(0, i), unter: text.slice(i + 2) } : { titel: text, unter: undefined };
}

function PunktZeile({ p }: { p: Punkt }) {
  const { titel, unter } = teilen(p.text);
  return <Zeile href={p.href} titel={titel} unter={unter} punkt={p.dringend ? "bg-destructive" : undefined} />;
}

const KURZ = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "numeric", timeZone: "UTC" });

/** Von der KI erkannte Anfragen ohne Auftrag – ganz oben, mit Deadline. Antippen öffnet die Mail. */
async function Anfragen() {
  const [liste, anzahl] = await Promise.all([
    prisma.mailAnalyse.findMany({ where: { status: "NEU" }, orderBy: [{ deadline: { sort: "asc", nulls: "last" } }, { datum: "desc" }], take: 4 }),
    prisma.mailAnalyse.count({ where: { status: "NEU" } }),
  ]);
  if (anzahl === 0) return null;
  const jetzt = heute();
  const bald = tagPlus(jetzt, 7);
  return (
    <Gruppe titel="Neue Anfragen">
      {liste.map((a) => {
        const name = a.firma || a.kunde || a.absenderName || a.absender;
        const was = a.produkt ? `${a.menge ? `${a.menge}× ` : ""}${a.produkt}` : null;
        const deadline = a.deadline?.toISOString().slice(0, 10);
        return (
          <Zeile
            key={a.id}
            href={`/mails/finden?${new URLSearchParams({ id: a.messageId, ordner: a.ordner, uid: String(a.uid) })}`}
            links={<Initialen name={name} className="size-10" />}
            titel={name}
            unter={was || a.zusammenfassung || a.betreff}
            wert={deadline ? `bis ${KURZ.format(a.deadline!)}` : undefined}
            wertKlasse={deadline && deadline <= bald ? "text-destructive font-medium" : undefined}
          />
        );
      })}
      <Zeile href="/mails/anfragen" titel={<span className="text-brand">{anzahl > 4 ? `Alle ${anzahl} Anfragen` : "Zu den Anfragen"}</span>} pfeil={false} />
    </Gruppe>
  );
}

async function Aufgaben() {
  // Erkannte Anfragen stehen oben als eigene Liste
  const punkte = (await tagesplan()).filter((p) => p.href !== "/mails/anfragen");
  const dringend = punkte.filter((p) => p.dringend);
  const rest = punkte.filter((p) => !p.dringend);
  if (punkte.length === 0) {
    return (
      <Gruppe titel="Zu tun">
        <LeereZeile>Nichts Dringendes – guter Tag für Akquise oder Marketing.</LeereZeile>
      </Gruppe>
    );
  }
  return (
    <>
      {dringend.length > 0 && (
        <Gruppe titel="Jetzt erledigen">
          {dringend.map((p, i) => (
            <PunktZeile key={i} p={p} />
          ))}
        </Gruppe>
      )}
      {rest.length > 0 && (
        <Gruppe titel={dringend.length ? "Als Nächstes" : "Zu tun"}>
          {rest.slice(0, SOFORT).map((p, i) => (
            <PunktZeile key={i} p={p} />
          ))}
          {rest.length > SOFORT && (
            <li>
              <details className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center pl-4 text-[17px] text-brand group-open:hidden [&::-webkit-details-marker]:hidden">
                  <span className="trenner flex min-h-11 flex-1 items-center border-border pr-4">Alle {rest.length} anzeigen</span>
                </summary>
                <ul className="[&>li_.trenner]:border-t">
                  {rest.slice(SOFORT).map((p, i) => (
                    <PunktZeile key={i} p={p} />
                  ))}
                </ul>
              </details>
            </li>
          )}
        </Gruppe>
      )}
    </>
  );
}

function tagLabel(tag: string, jetzt: string) {
  if (tag <= jetzt) return "Heute";
  if (tag === tagPlus(jetzt, 1)) return "Morgen";
  return tagName(tag, { weekday: "short", day: "numeric", month: "short" });
}

async function Termine() {
  const jetzt = heute();
  let termine;
  try {
    termine = await termineLaden(new Date(), berlinZuDate(tagPlus(jetzt, 7)));
  } catch {
    return (
      <Gruppe titel="Termine">
        <LeereZeile>Kalender gerade nicht erreichbar.</LeereZeile>
      </Gruppe>
    );
  }
  return (
    <Gruppe titel="Termine">
      {termine.length === 0 && <LeereZeile>Keine Termine in den nächsten 7 Tagen.</LeereZeile>}
      {termine.slice(0, 5).map((t) => (
        <Zeile
          key={`${t.datei}-${t.start.getTime()}`}
          href={terminLink(t)}
          titel={t.titel}
          unter={`${tagLabel(t.startTag, jetzt)}${!t.ganztags && t.startTag >= jetzt ? `, ${zeitVon(t.start)}` : ""}`}
          links={<span className="h-8 w-1 shrink-0 rounded-full" style={{ backgroundColor: kalenderInfo(t.kalender).farbe }} aria-hidden />}
        />
      ))}
      {termine.length > 5 && <Zeile href="/kalender" titel={<span className="text-brand">Alle {termine.length} im Kalender</span>} pfeil={false} />}
    </Gruppe>
  );
}

/** Pakete, die zu dir unterwegs sind – nächste Ankunft zuerst. */
async function Pakete() {
  const pakete = await offenePakete("EINGEHEND");
  if (pakete.length === 0) return null;
  const jetzt = heute();
  const morgen = tagPlus(jetzt, 1);
  const wann = (p: (typeof pakete)[number]) => {
    if (p.status !== "ANGEKUENDIGT" && p.status !== "UNTERWEGS") return { text: STATUS_TEXT[p.status].name, klasse: STATUS_TEXT[p.status].klasse };
    if (vermutlichDa(p)) return { text: "schon da?", klasse: "text-ton-gold" };
    const t = p.ankunft?.toISOString().slice(0, 10);
    if (!t) return { text: `seit ${tagText(p.createdAt, true)}`, klasse: undefined };
    if (t === jetzt) return { text: "heute", klasse: "text-ton-gruen font-medium" };
    if (t === morgen) return { text: "morgen", klasse: undefined };
    if (t < jetzt) return { text: "überfällig", klasse: "text-ton-gold" };
    return { text: tagText(p.ankunft!, true), klasse: undefined };
  };
  return (
    <Gruppe titel="Pakete an dich">
      {pakete.slice(0, 4).map((p) => {
        const w = wann(p);
        return (
          <Zeile key={p.id} href={`/pakete/${p.id}`} links={<DienstMarke dienst={p.dienst} />} titel={p.titel} unter={p.meldung ?? dienstName(p.dienst)} wert={w.text} wertKlasse={w.klasse} />
        );
      })}
      {pakete.length > 4 && <Zeile href="/pakete" titel={<span className="text-brand">Alle {pakete.length} Pakete</span>} pfeil={false} />}
    </Gruppe>
  );
}

function LaedtGruppe({ titel }: { titel: string }) {
  return (
    <Gruppe titel={titel}>
      {[0, 1, 2].map((i) => (
        <li key={i} className="px-4 py-2.5" aria-label="Lädt …">
          <div className="h-6 animate-pulse rounded-md bg-muted" />
        </li>
      ))}
    </Gruppe>
  );
}

const kachelLaedt = <div className="h-[62px] animate-pulse rounded-xl bg-card" />;

function begruessung() {
  const stunde = Number(new Intl.DateTimeFormat("de-DE", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Berlin" }).format(new Date()));
  if (stunde < 11) return "Guten Morgen";
  if (stunde < 18) return "Hallo";
  return "Guten Abend";
}

export default async function UebersichtPage() {
  const user = await requireUser();
  const vorname = user.name?.trim().split(/\s+/)[0];
  const datum = tagName(heute(), { weekday: "long", day: "numeric", month: "long" });
  return (
    <>
      <PageHeader title="Heute" description={`${vorname ? `${begruessung()}, ${vorname}` : begruessung()} · ${datum}`}>
        <PlusKnopf href="/auftraege/neu" label="Neuer Auftrag" />
      </PageHeader>

      <div className="mb-7 grid grid-cols-3 gap-2.5">
        <Suspense fallback={kachelLaedt}>
          <AuftraegeKachel />
        </Suspense>
        <Suspense fallback={kachelLaedt}>
          <AnfragenKachel />
        </Suspense>
        <Suspense fallback={kachelLaedt}>
          <UmsatzKachel />
        </Suspense>
      </div>

      <div className="md:grid md:grid-cols-2 md:gap-6">
        <div>
          <Suspense fallback={null}>
            <Anfragen />
          </Suspense>
          <Suspense fallback={<LaedtGruppe titel="Zu tun" />}>
            <Aufgaben />
          </Suspense>
        </div>
        <div>
          <Suspense fallback={<LaedtGruppe titel="Termine" />}>
            <Termine />
          </Suspense>
          <Suspense fallback={<LaedtGruppe titel="Pakete an dich" />}>
            <Pakete />
          </Suspense>
        </div>
      </div>
    </>
  );
}
