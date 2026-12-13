import Link from "next/link";
import { Building2 } from "lucide-react";

/** Hinweis, solange Anschrift/Kontakt für den Briefkopf fehlen. */
export function FirmaHinweis() {
  return (
    <p className="mb-5 flex max-w-3xl items-start gap-2 rounded-xl bg-ton-gold/12 px-3 py-2.5 text-sm text-ton-gold">
      <Building2 className="mt-0.5 size-4 shrink-0" />
      <span>
        Für Briefkopf und Fußzeile fehlen noch Firmendaten.{" "}
        <Link href="/einstellungen" className="font-medium underline underline-offset-2">
          Jetzt unter Einstellungen eintragen
        </Link>
      </span>
    </p>
  );
}
