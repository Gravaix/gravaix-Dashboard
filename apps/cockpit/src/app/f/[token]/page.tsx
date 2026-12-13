import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckCircle2, FileText, Mail, PencilLine, Phone } from "lucide-react";
import { Entscheidung } from "@/components/freigabe/entscheidung";
import { firmendatenLaden } from "@/lib/angebot/firma";
import { prisma } from "@/lib/db";
import { FREIGABE_TYP, ZEIT, abgelaufen } from "@/lib/freigabe/freigabe";

// Öffentliche Seite (ohne Login) für den Kunden: Gravurvorschau prüfen und freigeben.
// Zeigt nur, was Celiano für diese Freigabe ausgewählt hat – keine Preise, keine anderen Aufträge.

export const metadata: Metadata = { title: { absolute: "Gravurfreigabe · Gravaix" }, robots: { index: false, follow: false } };

export default async function FreigabeSeite({ params }: PageProps<"/f/[token]">) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) notFound();
  const [f, firma] = await Promise.all([
    prisma.freigabe.findUnique({ where: { token }, include: { auftrag: { select: { titel: true } } } }),
    firmendatenLaden(),
  ]);
  if (!f) notFound();
  // Gibt es eine neuere Version, gilt dieser Link als ersetzt – egal, wie er entschieden wurde
  const ersetzt = f.status === "ERSETZT" || (await prisma.freigabe.count({ where: { auftragId: f.auftragId, version: { gt: f.version } } })) > 0;
  const dateien = ersetzt ? [] : await prisma.auftragDatei.findMany({
    where: { id: { in: f.dateiIds }, auftragId: f.auftragId },
    select: { id: true, typ: true },
    orderBy: { id: "asc" },
  });
  const gezeigt = dateien.filter((d) => FREIGABE_TYP.test(d.typ));
  const firmaName = firma.name || "Gravaix Lasermanufaktur";

  return (
    <main className="mx-auto grid w-full max-w-2xl gap-6 px-4 py-8 pb-[calc(env(safe-area-inset-bottom)+2rem)] md:py-12">
      <header className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-brand text-lg font-bold text-brand-foreground">G</span>
        <span>
          <span className="block text-[11px] font-semibold tracking-[0.3em] text-brand uppercase">{firmaName}</span>
          <span className="block text-lg font-semibold">Gravurfreigabe</span>
        </span>
      </header>

      <div>
        <h1 className="text-2xl font-semibold">{f.auftrag.titel}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Version {f.version} · erstellt am {f.createdAt.toLocaleString("de-DE", ZEIT)}
        </p>
      </div>

      {ersetzt ? (
        <Hinweis>Diese Vorschau wurde durch eine neuere Version ersetzt. Bitte nutzen Sie den Link aus der letzten Nachricht.</Hinweis>
      ) : (
        <>
          {f.status === "FREIGEGEBEN" && (
            <p className="flex items-start gap-2 rounded-xl bg-ton-gruen/12 px-4 py-3 text-sm text-ton-gruen">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              <span>
                Vielen Dank – freigegeben am {f.entschiedenAm?.toLocaleString("de-DE", ZEIT)}
                {f.kundeName ? ` von ${f.kundeName}` : ""}. Wir legen jetzt los.
              </span>
            </p>
          )}
          {f.status === "AENDERUNG" && (
            <p className="flex items-start gap-2 rounded-xl bg-ton-gold/12 px-4 py-3 text-sm text-ton-gold">
              <PencilLine className="mt-0.5 size-4 shrink-0" />
              <span>
                Vielen Dank – Ihr Änderungswunsch ist angekommen. Sie bekommen eine neue Vorschau.
                {f.kommentar && <span className="mt-1 block whitespace-pre-wrap text-foreground/80">„{f.kommentar}“</span>}
              </span>
            </p>
          )}

          {gezeigt.length > 0 && (
            <section className="grid gap-3" aria-label="Vorschau">
              {gezeigt.map((d) => {
                const link = `/api/f/${token}/${d.id}`;
                return d.typ === "application/pdf" ? (
                  <a key={d.id} href={link} target="_blank" rel="noopener" className="flex items-center gap-3 rounded-xl bg-card p-4 text-sm ring-1 ring-border hover:bg-muted">
                    <FileText className="size-6 shrink-0 text-brand" />
                    <span>
                      <span className="block font-medium">Vorschau als PDF öffnen</span>
                      <span className="text-xs text-muted-foreground">öffnet in einem neuen Fenster</span>
                    </span>
                  </a>
                ) : (
                  <a key={d.id} href={link} target="_blank" rel="noopener" className="block overflow-hidden rounded-2xl bg-white ring-1 ring-border">
                    {/* eslint-disable-next-line @next/next/no-img-element -- Vorschau mit Wasserzeichen vom Server */}
                    <img src={link} alt="Gravurvorschau" className="w-full" />
                  </a>
                );
              })}
              <p className="text-xs text-muted-foreground">Antippen vergrößert. Das Wasserzeichen erscheint nicht auf dem fertigen Stück.</p>
            </section>
          )}

          {(f.produkt || f.menge || f.gravurtext || f.hinweis) && (
            <dl className="grid gap-3 rounded-2xl bg-card p-4 text-sm ring-1 ring-border md:p-5">
              {f.produkt && <Zeile name="Produkt">{f.produkt}</Zeile>}
              {f.menge && <Zeile name="Menge">{f.menge.toLocaleString("de-DE")} Stück</Zeile>}
              {f.gravurtext && (
                <Zeile name="Gravurtext">
                  <span className="block rounded-lg bg-muted/60 px-3 py-2 font-mono text-[15px] whitespace-pre-wrap">{f.gravurtext}</span>
                </Zeile>
              )}
              {f.hinweis && <Zeile name="Hinweis">{f.hinweis}</Zeile>}
            </dl>
          )}

          {f.status === "OFFEN" &&
            (abgelaufen(f) ? (
              <Hinweis>Dieser Link ist abgelaufen. Bitte melden Sie sich kurz, dann schicken wir eine neue Vorschau.</Hinweis>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  Bitte prüfen Sie alles genau – besonders Namen, Zahlen und Schreibweise. Offen bis {f.gueltigBis.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "medium" })}.
                </p>
                <Entscheidung token={token} />
              </>
            ))}
        </>
      )}

      {(firma.telefon || firma.email) && (
        <footer className="grid gap-1 border-t pt-4 text-sm text-muted-foreground">
          <span>Fragen? {firma.inhaber || firmaName}</span>
          <span className="flex flex-wrap gap-x-4 gap-y-1">
            {firma.telefon && (
              <a href={`tel:${firma.telefon.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1.5 hover:text-foreground">
                <Phone className="size-3.5" /> {firma.telefon}
              </a>
            )}
            {firma.email && (
              <a href={`mailto:${firma.email}`} className="inline-flex items-center gap-1.5 hover:text-foreground">
                <Mail className="size-3.5" /> {firma.email}
              </a>
            )}
          </span>
        </footer>
      )}
    </main>
  );
}

function Zeile({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[8rem_minmax(0,1fr)]">
      <dt className="text-muted-foreground">{name}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

function Hinweis({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-muted px-4 py-3 text-sm">{children}</p>;
}
