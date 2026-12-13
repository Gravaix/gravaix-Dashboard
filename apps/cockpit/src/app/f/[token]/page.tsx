import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, FileText, Mail, Maximize2, PencilLine, Phone, RefreshCw } from "lucide-react";
import { Entscheidung } from "@/components/freigabe/entscheidung";
import { NachOben } from "@/components/freigabe/nach-oben";
import { firmendatenLaden } from "@/lib/angebot/firma";
import { prisma } from "@/lib/db";
import { FREIGABE_TYP, ZEIT, abgelaufen } from "@/lib/freigabe/freigabe";

// Öffentliche Seite (ohne Login) für den Kunden: Gravurvorschau prüfen und freigeben.
// Bewusst hell gestaltet (Kundenseite), unabhängig vom dunklen Cockpit.
// Zeigt nur, was Celiano für diese Freigabe ausgewählt hat – keine Preise, keine anderen Aufträge.

export const metadata: Metadata = { title: { absolute: "Gravurfreigabe · Gravaix" }, robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light" };

const KARTE = "rounded-3xl bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_rgba(0,0,0,0.06)] ring-1 ring-neutral-200/70";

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
  const dateien = ersetzt
    ? []
    : await prisma.auftragDatei.findMany({ where: { id: { in: f.dateiIds }, auftragId: f.auftragId }, select: { id: true, typ: true }, orderBy: { id: "asc" } });
  const gezeigt = dateien.filter((d) => FREIGABE_TYP.test(d.typ));
  const firmaName = firma.name || "Gravaix Lasermanufaktur";
  const vorbei = abgelaufen(f);

  return (
    <div className="min-h-dvh w-full bg-neutral-100 text-neutral-900 [color-scheme:light]">
      {/* Hintergrund von html/body hell, damit beim Überscrollen am iPhone nichts Dunkles aufblitzt */}
      <style>{`html,body{background:#f5f5f4 !important;color-scheme:light}`}</style>

      <header className="border-b border-neutral-200/80 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-5 py-4">
          <span className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e6c27a] to-[#c3913a] text-lg font-bold text-white shadow-sm">G</span>
          <span className="leading-tight">
            <span className="block text-[11px] font-semibold tracking-[0.28em] text-[#a87b2c] uppercase">{firmaName}</span>
            <span className="block text-sm text-neutral-500">Gravurfreigabe</span>
          </span>
        </div>
      </header>

      <main className="mx-auto grid max-w-2xl gap-5 px-4 py-6 pb-[calc(env(safe-area-inset-bottom)+2.5rem)] md:px-5 md:py-10">
        <div className="px-1">
          <p className="text-sm font-medium text-neutral-500">{f.status === "OFFEN" && !ersetzt && !vorbei ? "Bitte prüfen" : "Ihr Auftrag"}</p>
          <h1 className="mt-0.5 text-[28px] leading-tight font-semibold tracking-tight">{f.auftrag.titel}</h1>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs text-neutral-500 ring-1 ring-neutral-200">
            Version {f.version} · {f.createdAt.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "medium" })}
          </p>
        </div>

        {ersetzt ? (
          <Status icon={<RefreshCw className="size-6" />} farbe="neutral" titel="Neuere Version verfügbar">
            Diese Vorschau wurde ersetzt. Bitte nutzen Sie den Link aus der letzten Nachricht.
          </Status>
        ) : (
          <>
            {f.status === "FREIGEGEBEN" && (
              <Status icon={<CheckCircle2 className="size-7" />} farbe="gruen" titel="Vielen Dank – freigegeben!">
                Freigegeben am {f.entschiedenAm?.toLocaleString("de-DE", ZEIT)}
                {f.kundeName ? ` von ${f.kundeName}` : ""}. Wir starten jetzt mit der Fertigung.
                <NachOben />
              </Status>
            )}
            {f.status === "AENDERUNG" && (
              <Status icon={<PencilLine className="size-6" />} farbe="rot" titel="Änderungswunsch erhalten">
                Danke! Sie bekommen in Kürze eine überarbeitete Vorschau.
                <NachOben />
                {f.kommentar && <span className="mt-2 block rounded-2xl bg-white/70 px-3 py-2 whitespace-pre-wrap text-neutral-700">„{f.kommentar}“</span>}
              </Status>
            )}

            {gezeigt.length > 0 && (
              <section className="grid gap-3" aria-label="Vorschau">
                {gezeigt.map((d) => {
                  const link = `/api/f/${token}/${d.id}`;
                  return d.typ === "application/pdf" ? (
                    <a key={d.id} href={link} target="_blank" rel="noopener" className={`${KARTE} flex items-center gap-4 p-4 transition hover:bg-neutral-50`}>
                      <span className="flex size-12 items-center justify-center rounded-2xl bg-[#f6ecd9] text-[#a87b2c]">
                        <FileText className="size-6" />
                      </span>
                      <span className="flex-1">
                        <span className="block font-semibold">Vorschau als PDF</span>
                        <span className="text-sm text-neutral-500">Tippen zum Öffnen</span>
                      </span>
                      <Maximize2 className="size-4 text-neutral-400" />
                    </a>
                  ) : (
                    <a key={d.id} href={link} target="_blank" rel="noopener" className={`${KARTE} group relative block overflow-hidden`}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- Vorschau mit Wasserzeichen vom Server */}
                      <img src={link} alt="Gravurvorschau" className="w-full" />
                      <span className="absolute right-3 bottom-3 flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-xs text-white backdrop-blur">
                        <Maximize2 className="size-3" /> Vergrößern
                      </span>
                    </a>
                  );
                })}
                <p className="px-1 text-xs text-neutral-500">Das Wasserzeichen „Vorschau“ erscheint nicht auf dem fertigen Stück.</p>
              </section>
            )}

            {(f.produkt || f.menge || f.gravurtext || f.hinweis) && (
              <section className={`${KARTE} divide-y divide-neutral-100`}>
                {f.produkt && <Zeile name="Produkt">{f.produkt}</Zeile>}
                {f.menge && <Zeile name="Menge">{f.menge.toLocaleString("de-DE")} Stück</Zeile>}
                {f.gravurtext && (
                  <Zeile name="Gravurtext">
                    <span className="mt-1 block rounded-2xl bg-neutral-50 px-4 py-3 font-mono text-[15px] leading-relaxed whitespace-pre-wrap ring-1 ring-neutral-200/70">
                      {f.gravurtext}
                    </span>
                  </Zeile>
                )}
                {f.hinweis && <Zeile name="Hinweis">{f.hinweis}</Zeile>}
              </section>
            )}

            {f.status === "OFFEN" &&
              (vorbei ? (
                <Status icon={<Clock className="size-6" />} farbe="neutral" titel="Link abgelaufen">
                  Bitte melden Sie sich kurz – wir schicken Ihnen gern eine neue Vorschau.
                </Status>
              ) : (
                <>
                  <Entscheidung token={token} />
                  <p className="px-1 text-center text-xs text-neutral-400">
                    Offen bis {f.gueltigBis.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "medium" })}
                  </p>
                </>
              ))}
          </>
        )}

        {(firma.telefon || firma.email) && (
          <footer className="mt-2 grid gap-3 px-1 text-sm text-neutral-500">
            <span>Fragen? {firma.inhaber || firmaName} hilft gern.</span>
            <span className="flex flex-wrap gap-2">
              {firma.telefon && (
                <a
                  href={`tel:${firma.telefon.replace(/[^\d+]/g, "")}`}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-neutral-700 ring-1 ring-neutral-200 hover:bg-neutral-50"
                >
                  <Phone className="size-4" /> {firma.telefon}
                </a>
              )}
              {firma.email && (
                <a href={`mailto:${firma.email}`} className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-neutral-700 ring-1 ring-neutral-200 hover:bg-neutral-50">
                  <Mail className="size-4" /> {firma.email}
                </a>
              )}
            </span>
          </footer>
        )}
      </main>
    </div>
  );
}

function Zeile({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 px-5 py-4">
      <span className="text-xs font-medium tracking-wide text-neutral-400 uppercase">{name}</span>
      <span className="min-w-0 text-[15px]">{children}</span>
    </div>
  );
}

const FARBEN = {
  gruen: "bg-emerald-50 text-emerald-900 ring-emerald-200 [&_.icon]:bg-emerald-500",
  rot: "bg-red-50 text-red-900 ring-red-200 [&_.icon]:bg-red-500",
  neutral: "bg-white text-neutral-800 ring-neutral-200 [&_.icon]:bg-neutral-400",
};

function Status({ icon, farbe, titel, children }: { icon: React.ReactNode; farbe: keyof typeof FARBEN; titel: string; children: React.ReactNode }) {
  return (
    <section className={`flex items-start gap-4 rounded-3xl p-5 ring-1 ${FARBEN[farbe]}`} role="status">
      <span className="icon flex size-12 shrink-0 items-center justify-center rounded-2xl text-white">{icon}</span>
      <span className="grid gap-1 pt-0.5">
        <span className="text-lg font-semibold tracking-tight">{titel}</span>
        <span className="text-sm leading-relaxed opacity-80">{children}</span>
      </span>
    </section>
  );
}
