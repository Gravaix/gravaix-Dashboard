import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Rechner } from "@/components/preis/rechner";
import { heuteTag, satzZuText, standardSatz } from "@/lib/auftrag/steuer";
import { prisma } from "@/lib/db";
import { stundensatz } from "@/lib/preis/kalkulation";
import { kalkulationLaden } from "@/lib/preis/kalkulation-laden";

export const metadata: Metadata = { title: "Preisrechner" };

export default async function RechnerPage() {
  const [posten, staffeln, kalk] = await Promise.all([
    prisma.preis.findMany({
      where: { archiviert: false },
      orderBy: [{ sortierung: "asc" }, { name: "asc" }],
      select: { id: true, name: true, art: true, preisCent: true, einkaufCent: true, einmalig: true, minuten: true },
    }),
    prisma.preisStaffel.findMany({ orderBy: { abMenge: "asc" }, select: { abMenge: true, rabattProzent: true } }),
    kalkulationLaden(),
  ]);
  return (
    <>
      <PageHeader title="Preisrechner" description="Rohling, Gravur und Stückzahl wählen – der Preis rechnet sich sofort." />
      <p className="-mt-3 mb-6 text-sm">
        <Link href="/preise" className="text-muted-foreground underline underline-offset-2 hover:text-foreground">
          Preise und Rabatte bearbeiten
        </Link>
        <span className="text-muted-foreground"> · </span>
        <Link href="/einstellungen#kalkulation" className="text-muted-foreground underline underline-offset-2 hover:text-foreground">
          Stundensatz
        </Link>
      </p>
      <Rechner posten={posten} staffeln={staffeln} stundensatzCent={stundensatz(kalk)} steuer={satzZuText(standardSatz(heuteTag()))} />
    </>
  );
}
