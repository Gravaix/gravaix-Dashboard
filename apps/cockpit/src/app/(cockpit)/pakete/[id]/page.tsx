import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink, MapPin, Package, Send } from "lucide-react";
import { sendungAktion } from "@/app/(cockpit)/pakete/actions";
import { Gruppe, KopfLink } from "@/components/liste";
import { PageHeader } from "@/components/page-header";
import { NummerKopieren } from "@/components/sendung/nummer-kopieren";
import { Button } from "@/components/ui/button";
import { ABGESCHLOSSEN, auftragNummer } from "@/lib/auftrag/status";
import { prisma } from "@/lib/db";
import { heute, tagPlus } from "@/lib/kalender/zeit";
import { nachrichtLink } from "@/lib/mail/format";
import { DIENST_FARBE, dienstName, linkFuer, nummerGruppiert, SCHRITT, SCHRITTE, STATUS_TEXT, tagText, zeitpunkt } from "@/lib/sendung/anzeige";
import { ereignisSatz, statusFinden } from "@/lib/sendung/erkennen";

export const metadata: Metadata = { title: "Paket" };

function AktionKnopf({ id, was, children, rot }: { id: number; was: string; children: React.ReactNode; rot?: boolean }) {
  return (
    <li>
      <form action={sendungAktion}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="was" value={was} />
        <button type="submit" className={`flex min-h-11 w-full items-center pl-4 text-left text-[17px] transition-colors hover:bg-muted/60 ${rot ? "text-destructive" : "text-brand"}`}>
          <span className="trenner flex min-h-11 flex-1 items-center border-border pr-4">{children}</span>
        </button>
      </form>
    </li>
  );
}

function Partei({ icon: Icon, label, name, adresse }: { icon: typeof Send; label: string; name: string; adresse?: string | null }) {
  return (
    <li className="flex gap-3 pl-4">
      <Icon className="mt-3.5 size-5 shrink-0 text-muted-foreground" />
      <div className="trenner min-w-0 flex-1 border-border py-3 pr-4">
        <p className="text-[13px] text-muted-foreground">{label}</p>
        <p className="text-[17px] font-semibold">{name}</p>
        {adresse && <p className="text-[15px] text-muted-foreground">{adresse}</p>}
      </div>
    </li>
  );
}

export default async function PaketPage({ params }: PageProps<"/pakete/[id]">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id < 1) notFound();
  const s = await prisma.sendung.findUnique({
    where: { id },
    include: { auftrag: { select: { id: true, titel: true, kunde: true } }, mails: { orderBy: { datum: "desc" }, take: 30 } },
  });
  if (!s) notFound();
  const auftraege = await prisma.auftrag.findMany({
    where: { OR: [{ status: { notIn: ABGESCHLOSSEN } }, ...(s.auftragId ? [{ id: s.auftragId }] : [])] },
    orderBy: { id: "desc" },
    select: { id: true, titel: true, kunde: true },
    take: 100,
  });

  const link = linkFuer(s);
  const farbe = DIENST_FARBE[s.dienst];
  const st = STATUS_TEXT[s.status];
  const jetzt = heute();
  const gestern = tagPlus(jetzt, -1);
  const schritt = SCHRITT[s.status];
  const ankunftTag = s.ankunft?.toISOString().slice(0, 10);
  const gross =
    s.status === "ZUGESTELLT"
      ? `Zugestellt${s.ankunft ? ` am ${tagText(s.ankunft, true)}` : ""}`
      : s.status === "ABHOLBEREIT"
        ? "Liegt zur Abholung bereit"
        : s.status === "PROBLEM"
          ? "Problem bei der Zustellung"
          : s.status === "HEUTE" || ankunftTag === jetzt
            ? "Kommt heute"
            : s.ankunft
              ? `Ankunft ${ankunftTag === tagPlus(jetzt, 1) ? "morgen" : tagText(s.ankunft, true)}${s.ankunftBis ? ` – ${tagText(s.ankunftBis, true)}` : ""}`
              : "Ankunft noch unbekannt";

  const raus = s.richtung === "AUSGEHEND";
  const absender = raus ? { name: "Gravaix Lasermanufaktur", adresse: null } : { name: s.absender ?? s.titel, adresse: s.absenderAdresse };
  const empfaenger = raus
    ? { name: s.empfaenger ?? s.auftrag?.kunde ?? s.titel.replace(/^.* an /, ""), adresse: s.empfaengerAdresse }
    : { name: s.empfaenger ?? "Du (Gravaix)", adresse: s.empfaengerAdresse };

  const verlauf = s.mails.map((m) => {
    const status = m.status ?? statusFinden(m.betreff, "");
    return { id: m.id, satz: m.satz ?? ereignisSatz(m.betreff, "", status), wann: zeitpunkt(m.datum, jetzt, gestern), href: nachrichtLink(m.ordner, m.uid), problem: status === "PROBLEM" };
  });

  return (
    <>
      <PageHeader title={s.titel} description={raus ? "Paket an einen Kunden" : "Paket an dich"}>
        <KopfLink href={raus ? "/pakete?ansicht=verschickt" : "/pakete"}>
          <span className="-ml-2 inline-flex items-center">
            <ChevronLeft className="size-6" strokeWidth={2.4} />
            Pakete
          </span>
        </KopfLink>
        <span className="flex-1" />
      </PageHeader>

      <div className="max-w-2xl">
        {/* Kopf in den Farben des Paketdienstes */}
        <section className="mb-7 overflow-hidden rounded-2xl bg-card">
          <div className="flex items-center justify-between px-4 py-3" style={{ backgroundColor: farbe.bg, color: farbe.fg }}>
            <span className="text-[20px] font-extrabold tracking-tight">{dienstName(s.dienst)}</span>
            <span className="rounded-full bg-black/15 px-2.5 py-0.5 text-[13px] font-semibold">{st.name}</span>
          </div>
          <div className="px-4 pt-4 pb-4">
            <p className={`text-[22px] font-bold tracking-tight ${s.status === "PROBLEM" ? "text-destructive" : ""}`}>{gross}</p>
            <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-label="Fortschritt">
              {SCHRITTE.map((name, i) => (
                <li key={name} className="min-w-0">
                  <span
                    className={`block h-1.5 rounded-full ${i <= schritt ? "" : "bg-muted"}`}
                    style={i <= schritt ? { backgroundColor: s.status === "PROBLEM" && i === schritt ? "var(--destructive)" : farbe.bg === "#FFCC00" ? farbe.fg : farbe.bg } : undefined}
                  />
                  <span className={`mt-1.5 block truncate text-[11px] ${i === schritt ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{name}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {link && (
          <Button nativeButton={false} render={<a href={link} target="_blank" rel="noopener noreferrer" />} size="lg" className="mb-7 h-[50px] w-full rounded-xl text-[17px] font-semibold">
            <ExternalLink /> Live beim Paketdienst ansehen
          </Button>
        )}

        <Gruppe titel="Tracking-Information">
          <li className="flex items-center gap-3 py-2 pr-2 pl-4">
            <Package className="size-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] text-muted-foreground">Sendungsnummer</p>
              <p className="text-[17px] font-semibold tabular-nums">{nummerGruppiert(s.nummer)}</p>
            </div>
            <NummerKopieren nummer={s.nummer} />
          </li>
        </Gruppe>

        <Gruppe>
          <Partei icon={Send} label="Absender" name={absender.name} adresse={absender.adresse} />
          <Partei icon={MapPin} label="Empfänger" name={empfaenger.name} adresse={empfaenger.adresse} />
          {s.auftrag && (
            <li>
              <Link href={`/auftraege/${s.auftrag.id}`} className="flex min-h-11 items-center gap-3 px-4 py-2.5 text-[17px] hover:bg-muted/60">
                <span className="trenner flex-1 text-brand">
                  Auftrag {auftragNummer(s.auftrag.id)} {s.auftrag.titel}
                </span>
              </Link>
            </li>
          )}
        </Gruppe>

        <Gruppe titel="Verlauf" fuss="Aus deinen Mails. Zwischenschritte ohne Mail zeigt nur der Paketdienst selbst („Live beim Paketdienst ansehen“).">
          {verlauf.length === 0 ? (
            <li className="px-4 py-3 text-[15px] text-muted-foreground">Von Hand eingetragen am {zeitpunkt(s.createdAt, jetzt, gestern)}</li>
          ) : (
            <li className="px-4 py-4">
              <ol className="relative">
                {verlauf.map((e, i) => (
                  <li key={e.id} className="relative flex gap-3 pb-5 last:pb-0">
                    {i < verlauf.length - 1 && <span className="absolute top-3 bottom-0 left-[5px] w-0.5 bg-border" aria-hidden />}
                    <span
                      className={`relative mt-1.5 size-3 shrink-0 rounded-full ${i === 0 ? "" : "bg-muted-foreground/40"}`}
                      style={i === 0 ? { backgroundColor: e.problem ? "var(--destructive)" : farbe.bg === "#FFCC00" ? farbe.fg : farbe.bg } : undefined}
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <p className={`text-[16px] leading-snug ${i === 0 ? "font-semibold" : ""}`}>{e.satz}</p>
                      <p className="mt-0.5 text-[13px] text-muted-foreground">
                        {e.wann} ·{" "}
                        <Link href={e.href} className="text-brand hover:underline">
                          Mail öffnen
                        </Link>
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </li>
          )}
        </Gruppe>

        <Gruppe titel="Auftrag verknüpfen" fuss="Für Pakete an Kunden: dann steht das Paket auch im Auftrag.">
          <li className="px-4 py-2">
            <form action={sendungAktion} className="flex items-center gap-2">
              <input type="hidden" name="id" value={s.id} />
              <input type="hidden" name="was" value="auftrag" />
              <select name="auftragId" defaultValue={s.auftragId ?? ""} aria-label="Auftrag" className="h-10 min-w-0 flex-1 rounded-lg border bg-card px-2 text-[15px]">
                <option value="">– kein Auftrag –</option>
                {auftraege.map((a) => (
                  <option key={a.id} value={a.id}>
                    {auftragNummer(a.id)} {a.titel} ({a.kunde})
                  </option>
                ))}
              </select>
              <Button type="submit" variant="outline" className="h-10">
                Übernehmen
              </Button>
            </form>
          </li>
        </Gruppe>

        <Gruppe>
          {s.status !== "ZUGESTELLT" && <AktionKnopf id={s.id} was="zugestellt">Ist angekommen</AktionKnopf>}
          <AktionKnopf id={s.id} was="richtung">
            {raus ? "Ist doch ein Paket an mich" : "Ist ein Paket an einen Kunden"}
          </AktionKnopf>
          <AktionKnopf id={s.id} was={s.ausgeblendet ? "einblenden" : "ausblenden"} rot={!s.ausgeblendet}>
            {s.ausgeblendet ? "Wieder anzeigen" : "Ausblenden (kein Paket / erledigt)"}
          </AktionKnopf>
        </Gruppe>
      </div>
    </>
  );
}
