import type { Metadata } from "next";
import { zieleSpeichern } from "@/app/(cockpit)/ziele/actions";
import { PageHeader } from "@/components/page-header";
import { ZieleFormular } from "@/components/ziele/ziele-formular";
import { centZuEingabe } from "@/lib/auftrag/geld";
import { prisma } from "@/lib/db";
import { istJahr, stichtag } from "@/lib/ziele/umsatz";

export const metadata: Metadata = { title: "Ziele bearbeiten" };

/** Korrektur fürs Eingabefeld: 0 → leer, -12050 → „-120,50“ */
function korrekturText(cent: number) {
  if (cent === 0) return "";
  return cent < 0 ? `-${centZuEingabe(-cent)}` : centZuEingabe(cent);
}

export default async function ZieleBearbeitenPage({ searchParams }: PageProps<"/ziele/bearbeiten">) {
  const params = await searchParams;
  const gewaehlt = Number(params.jahr);
  const jahr = istJahr(gewaehlt) ? gewaehlt : stichtag().jahr;
  const plan = await prisma.umsatzMonat.findMany({ where: { jahr } });

  const zeilen = Array.from({ length: 12 }, (_, i) => {
    const p = plan.find((z) => z.monat === i + 1);
    return {
      monat: i + 1,
      ziel: p?.zielCent ? centZuEingabe(p.zielCent) : "",
      korrektur: korrekturText(p?.korrekturCent ?? 0),
      marketing: p?.marketingCent ? centZuEingabe(p.marketingCent) : "",
      notiz: p?.notiz ?? "",
    };
  });

  return (
    <>
      <PageHeader
        title={`Ziele ${jahr}`}
        description="Umsatzziel pro Monat (netto). Korrektur = Umsatz, der weder in Lexware noch im Auftragsboard steht, z. B. ein vergessener Barverkauf – mit Minus auch zum Abziehen. Marketing = Ausgaben für Werbung im Monat (netto)."
      />
      <ZieleFormular aktion={zieleSpeichern} jahr={jahr} zeilen={zeilen} />
    </>
  );
}
