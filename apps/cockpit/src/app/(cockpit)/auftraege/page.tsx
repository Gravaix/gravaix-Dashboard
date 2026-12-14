import type { Metadata } from "next";
import { Search } from "lucide-react";
import { AuftragZeile } from "@/components/auftrag/auftrag-zeile";
import { Gruppe, KopfLink, LeereZeile, PlusKnopf, Umschalter } from "@/components/liste";
import { PageHeader } from "@/components/page-header";
import { ABGESCHLOSSEN, SPALTEN } from "@/lib/auftrag/status";
import { heuteTag } from "@/lib/auftrag/steuer";
import { prisma } from "@/lib/db";
import { tagPlus } from "@/lib/kalender/zeit";
import type { Prisma } from "@/generated/prisma/client";

export const metadata: Metadata = { title: "Aufträge" };

const ERLEDIGT_ANZAHL = 30;
const ANSICHTEN = ["offen", "woche", "erledigt"] as const;
type Ansicht = (typeof ANSICHTEN)[number];

function link(ansicht: Ansicht, q: string) {
  const p = new URLSearchParams();
  if (ansicht !== "offen") p.set("ansicht", ansicht);
  if (q) p.set("q", q);
  const s = p.toString();
  return s ? `/auftraege?${s}` : "/auftraege";
}

export default async function AuftraegePage({ searchParams }: PageProps<"/auftraege">) {
  const sp = await searchParams;
  const ansicht: Ansicht = ANSICHTEN.find((a) => a === sp.ansicht) ?? "offen";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const suche: Prisma.AuftragWhereInput = q
    ? { OR: [{ titel: { contains: q, mode: "insensitive" } }, { kunde: { contains: q, mode: "insensitive" } }, { produkt: { contains: q, mode: "insensitive" } }] }
    : {};
  const offenWhere = { status: { notIn: ABGESCHLOSSEN } };
  const bisWoche = new Date(`${tagPlus(heuteTag(), 7)}T00:00:00Z`);
  const sortierung: Prisma.AuftragOrderByWithRelationInput[] = [{ deadline: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }];

  const [anzahlOffen, auftraege, abgesagt] = await Promise.all([
    prisma.auftrag.count({ where: offenWhere }),
    ansicht === "erledigt"
      ? prisma.auftrag.findMany({ where: { status: "ERLEDIGT", ...suche }, orderBy: { erledigtAm: { sort: "desc", nulls: "last" } }, take: ERLEDIGT_ANZAHL })
      : prisma.auftrag.findMany({
          where: { ...offenWhere, ...suche, ...(ansicht === "woche" ? { deadline: { lte: bisWoche } } : {}) },
          orderBy: sortierung,
        }),
    ansicht === "erledigt"
      ? prisma.auftrag.findMany({ where: { status: "ABGESAGT", ...suche }, orderBy: { updatedAt: "desc" }, take: 20 })
      : Promise.resolve([]),
  ]);

  return (
    <>
      <PageHeader title="Aufträge">
        <KopfLink href="/preise/rechner">Rechner</KopfLink>
        <PlusKnopf href="/auftraege/neu" label="Neuer Auftrag" />
      </PageHeader>

      <form action="/auftraege" className="mb-3">
        {ansicht !== "offen" && <input type="hidden" name="ansicht" value={ansicht} />}
        <label className="flex h-9 items-center gap-1.5 rounded-[10px] bg-muted px-2.5">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Suchen"
            aria-label="Aufträge suchen"
            className="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted-foreground"
          />
        </label>
      </form>

      <Umschalter
        aktiv={ansicht}
        optionen={[
          { wert: "offen", name: `Offen (${anzahlOffen})`, href: link("offen", q) },
          { wert: "woche", name: "Diese Woche", href: link("woche", q) },
          { wert: "erledigt", name: "Erledigt", href: link("erledigt", q) },
        ]}
      />

      {ansicht === "erledigt" ? (
        <>
          <Gruppe titel={`Zuletzt erledigt`} fuss={auftraege.length === ERLEDIGT_ANZAHL ? `Die letzten ${ERLEDIGT_ANZAHL}.` : undefined}>
            {auftraege.length === 0 && <LeereZeile>{q ? "Nichts gefunden." : "Noch nichts erledigt."}</LeereZeile>}
            {auftraege.map((a) => (
              <AuftragZeile key={a.id} auftrag={a} />
            ))}
          </Gruppe>
          {abgesagt.length > 0 && (
            <Gruppe titel="Abgesagt">
              {abgesagt.map((a) => (
                <AuftragZeile key={a.id} auftrag={a} />
              ))}
            </Gruppe>
          )}
        </>
      ) : auftraege.length === 0 ? (
        <Gruppe>
          <LeereZeile>{q ? "Nichts gefunden." : ansicht === "woche" ? "Diese Woche ist nichts fällig." : "Keine offenen Aufträge."}</LeereZeile>
        </Gruppe>
      ) : (
        // Nach Stand gruppiert, von „In Produktion“ (am dringendsten) bis „Anfrage“
        [...SPALTEN]
          .filter((s) => s.status !== "ERLEDIGT")
          .sort((a, b) => REIHENFOLGE.indexOf(a.status) - REIHENFOLGE.indexOf(b.status))
          .map((s) => {
            const liste = auftraege.filter((a) => a.status === s.status);
            if (liste.length === 0) return null;
            return (
              <Gruppe key={s.status} titel={`${GRUPPE[s.status] ?? s.name} (${liste.length})`}>
                {liste.map((a) => (
                  <AuftragZeile key={a.id} auftrag={a} />
                ))}
              </Gruppe>
            );
          })
      )}
    </>
  );
}

const REIHENFOLGE = ["PRODUKTION", "VERSAND", "ANGEBOT", "ANFRAGE"];
const GRUPPE: Record<string, string> = { PRODUKTION: "In Produktion", VERSAND: "Zum Versand", ANGEBOT: "Angebot raus", ANFRAGE: "Anfrage" };
