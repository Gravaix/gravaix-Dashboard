import type { Metadata } from "next";
import { PenLine } from "lucide-react";
import { KreisKnopf } from "@/components/liste";
import { MailFehler } from "@/components/mail/mail-fehler";
import { PostfachListe } from "@/components/mail/postfaecher";
import { PageHeader } from "@/components/page-header";
import { prisma } from "@/lib/db";
import { ordnerListe } from "@/lib/mail/imap";

export const metadata: Metadata = { title: "Postfächer" };

/** Übersicht aller Ordner und Ansichten – am Handy der Einstieg wie in Apple Mail. */
export default async function PostfaecherPage() {
  let daten;
  try {
    const [ordner, anfragen] = await Promise.all([ordnerListe(), prisma.mailAnalyse.count({ where: { status: "NEU" } })]);
    daten = { ordner, anfragen };
  } catch (fehler) {
    return (
      <>
        <PageHeader title="Postfächer" />
        <MailFehler fehler={fehler} />
      </>
    );
  }
  return (
    <>
      <PageHeader title="Postfächer">
        <KreisKnopf href="/mails/neu" label="Neue Mail" icon={PenLine} />
      </PageHeader>
      <PostfachListe ordner={daten.ordner} anfragen={daten.anfragen} />
    </>
  );
}
