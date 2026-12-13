import type { Metadata } from "next";
import Link from "next/link";
import { Calculator, Plus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { StaffelFormular } from "@/components/preis/staffel-formular";
import { Marke } from "@/components/ton";
import { Button } from "@/components/ui/button";
import { centZuEuro } from "@/lib/auftrag/geld";
import { prisma } from "@/lib/db";
import { cn } from "@/lib/utils";
import { stundensatz } from "@/lib/preis/kalkulation";
import { kalkulationLaden } from "@/lib/preis/kalkulation-laden";
import { PREIS_ARTEN } from "@/lib/preis/rechnen";

export const metadata: Metadata = { title: "Preisliste" };

export default async function PreisePage() {
  const [preise, staffeln, kalk] = await Promise.all([
    prisma.preis.findMany({ where: { archiviert: false }, orderBy: [{ sortierung: "asc" }, { name: "asc" }] }),
    prisma.preisStaffel.findMany({ orderBy: { abMenge: "asc" } }),
    kalkulationLaden(),
  ]);
  const satz = stundensatz(kalk);
  /** Mindestpreis laut Finanzplan: Einkauf + Arbeitszeit × Stundensatz */
  const mindest = (p: (typeof preise)[number]) => (p.minuten === null ? null : (p.einkaufCent ?? 0) + Math.round((p.minuten / 60) * satz));
  const beispiele = preise.filter((p) => p.notiz === "Beispielpreis").length;

  return (
    <>
      <PageHeader title="Preisliste" description="Alle Preise netto. Grundlage für Rechner und Angebote." />
      <div className="-mt-2 mb-6 flex flex-wrap gap-2">
        <Button className="h-10 px-4" nativeButton={false} render={<Link href="/preise/rechner" />}>
          <Calculator /> Rechner
        </Button>
        <Button variant="outline" className="h-10 px-4" nativeButton={false} render={<Link href="/preise/neu" />}>
          <Plus /> Neuer Posten
        </Button>
      </div>
      {beispiele > 0 && (
        <p className="mb-6 max-w-3xl rounded-xl bg-ton-gold/12 px-3 py-2.5 text-sm text-ton-gold">
          {beispiele} Posten sind noch Beispielpreise. Tippe sie an und trage deine echten Preise ein – dann verschwindet die Markierung.
        </p>
      )}

      <div className="grid max-w-3xl gap-8">
        {PREIS_ARTEN.map((art) => {
          const liste = preise.filter((p) => p.art === art.art);
          if (liste.length === 0) return null;
          return (
            <section key={art.art}>
              <h2 className="mb-3 flex items-baseline gap-2 text-base font-semibold">
                {art.name}
                {art.hinweis && <span className="text-xs font-normal text-muted-foreground">{art.hinweis}</span>}
              </h2>
              <ul className="divide-y divide-border overflow-hidden rounded-2xl bg-card ring-1 ring-border">
                {liste.map((p) => (
                  <li key={p.id}>
                    <Link href={`/preise/${p.id}`} className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/50 md:px-4">
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium">{p.name}</span>
                          {p.notiz === "Beispielpreis" && <Marke ton="gold">Beispiel</Marke>}
                          {p.einmalig && <Marke ton="grau">einmalig</Marke>}
                        </span>
                        {(p.einkaufCent !== null || p.minuten !== null) && (
                          <span className="block text-xs text-muted-foreground">
                            {[
                              p.einkaufCent !== null && `Einkauf ${centZuEuro(p.einkaufCent)}`,
                              p.minuten !== null && `${p.minuten.toLocaleString("de-DE")} Min.`,
                              mindest(p) !== null && `mind. ${centZuEuro(mindest(p)!)}`,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        )}
                      </span>
                      <span className={cn("text-sm font-semibold tabular-nums", (mindest(p) ?? 0) > p.preisCent && "text-ton-rot")}>
                        {centZuEuro(p.preisCent)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}

        <section>
          <h2 className="mb-1 text-base font-semibold">Mengenrabatt</h2>
          <p className="mb-3 text-xs text-muted-foreground">Gilt für Stückpreise (Rohling, Gravur, Verpackung), nicht für einmalige Posten.</p>
          <div className="rounded-2xl bg-card p-4 ring-1 ring-border">
            <StaffelFormular staffeln={staffeln} />
          </div>
        </section>
      </div>
    </>
  );
}
