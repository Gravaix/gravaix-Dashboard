import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { Gruppe, LeereZeile, PlusKnopf, Umschalter, Zeile } from "@/components/liste";
import { PageHeader } from "@/components/page-header";
import { Initialen } from "@/components/ton";
import { centZuEuroRund } from "@/lib/auftrag/geld";
import { ABGESCHLOSSEN } from "@/lib/auftrag/status";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Kunden" };

const KURZ = { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit" } as const;


export default async function KundenPage({ searchParams }: PageProps<"/kunden">) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const kunden = await prisma.kunde.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { ansprechpartner: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { anschrift: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    include: { auftraege: { select: { status: true, preisCent: true, createdAt: true } } },
  });

  // Wer zuletzt einen Auftrag hatte, steht oben
  const zeilen = kunden
    .map((k) => {
      const letzter = k.auftraege.reduce<Date | null>((m, a) => (!m || a.createdAt > m ? a.createdAt : m), null);
      return {
        ...k,
        letzter,
        anzahl: k.auftraege.length,
        offen: k.auftraege.filter((a) => !ABGESCHLOSSEN.includes(a.status)).length,
        umsatz: k.auftraege.filter((a) => a.status === "ERLEDIGT").reduce((s, a) => s + (a.preisCent ?? 0), 0),
      };
    })
    .sort((a, b) => (b.letzter?.getTime() ?? b.createdAt.getTime()) - (a.letzter?.getTime() ?? a.createdAt.getTime()));
  const stammkunden = zeilen.filter((z) => z.anzahl >= 2).length;
  const sortierung = params.sortierung === "name" ? "name" : "zuletzt";
  const hier = (extra: Record<string, string>) => `/kunden?${new URLSearchParams({ ...(q ? { q } : {}), ...extra })}`;

  // Gruppen: nach Buchstaben (wie Kontakte) oder offen/zuletzt
  type Z = (typeof zeilen)[number];
  const gruppen: { titel?: string; liste: Z[] }[] = [];
  if (sortierung === "name") {
    const sortiert = [...zeilen].sort((a, b) => a.name.localeCompare(b.name, "de", { sensitivity: "base" }));
    for (const k of sortiert) {
      const b = k.name.trim().charAt(0).toLocaleUpperCase("de").normalize("NFD").charAt(0);
      const titel = /[A-Z]/.test(b) ? b : "#";
      const g = gruppen.at(-1);
      if (g?.titel === titel) g.liste.push(k);
      else gruppen.push({ titel, liste: [k] });
    }
  } else {
    const offen = zeilen.filter((z) => z.offen > 0);
    const rest = zeilen.filter((z) => z.offen === 0);
    if (offen.length) gruppen.push({ titel: "Mit offenen Aufträgen", liste: offen });
    if (rest.length) gruppen.push({ titel: offen.length ? "Zuletzt" : undefined, liste: rest });
  }

  return (
    <>
      <PageHeader title="Kunden" description={q ? `${zeilen.length} Treffer` : `${zeilen.length} Kunden · ${stammkunden} Stammkunden`}>
        <PlusKnopf href="/kunden/neu" label="Neuer Kunde" />
      </PageHeader>

      <form className="mb-4 flex items-center gap-2" role="search">
        {sortierung === "name" && <input type="hidden" name="sortierung" value="name" />}
        <label className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Name, E-Mail, Ort"
            aria-label="Kunden suchen"
            enterKeyHint="search"
            className="h-9 w-full rounded-[10px] bg-muted pr-3 pl-8 text-[17px] outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring/40 md:text-[15px]"
          />
        </label>
        {q && (
          <Link href={sortierung === "name" ? "/kunden?sortierung=name" : "/kunden"} className="px-1 text-[17px] text-brand hover:opacity-80 md:text-[15px]">
            Abbrechen
          </Link>
        )}
      </form>

      <Umschalter
        aktiv={sortierung}
        optionen={[
          { wert: "zuletzt", name: "Zuletzt", href: hier({}) },
          { wert: "name", name: "A–Z", href: hier({ sortierung: "name" }) },
        ]}
      />

      {zeilen.length === 0 ? (
        <Gruppe>
          <LeereZeile>{q ? "Kein Kunde gefunden." : "Noch keine Kunden. Sie entstehen automatisch, sobald du einen Auftrag anlegst."}</LeereZeile>
        </Gruppe>
      ) : (
        gruppen.map((g, i) => (
          <Gruppe key={g.titel ?? i} titel={g.titel}>
            {g.liste.map((k) => (
              <Zeile
                key={k.id}
                href={`/kunden/${k.id}`}
                links={<Initialen name={k.name} className="size-10 text-[13px]" />}
                titel={<span className="font-medium">{k.name}</span>}
                unter={
                  <>
                    {k.offen > 0 && <span className="font-medium text-ton-blau">{k.offen} offen · </span>}
                    {k.anzahl === 1 ? "1 Auftrag" : `${k.anzahl} Aufträge`}
                    {k.ansprechpartner || k.email ? ` · ${[k.ansprechpartner, k.email].filter(Boolean).join(" · ")}` : ""}
                  </>
                }
                wert={k.umsatz ? centZuEuroRund(k.umsatz) : k.letzter ? k.letzter.toLocaleDateString("de-DE", KURZ) : undefined}
              />
            ))}
          </Gruppe>
        ))
      )}
    </>
  );
}
