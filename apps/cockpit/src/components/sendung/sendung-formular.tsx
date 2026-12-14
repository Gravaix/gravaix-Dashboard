"use client";

import { useActionState } from "react";
import { sendungAnlegen, type FormStand } from "@/app/(cockpit)/pakete/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const DIENSTE = [
  ["auto", "Automatisch erkennen"],
  ["DHL", "DHL"],
  ["DPD", "DPD"],
  ["GLS", "GLS"],
  ["HERMES", "Hermes"],
  ["UPS", "UPS"],
  ["FEDEX", "FedEx"],
  ["AMAZON", "Amazon"],
  ["SONSTIGE", "Anderer"],
] as const;

const FELD = "h-11 w-full min-w-0 rounded-lg border bg-card px-3 text-[17px] md:text-sm md:h-10";

export function SendungFormular({
  richtung,
  auftragId,
  auftraege,
}: {
  richtung: "EINGEHEND" | "AUSGEHEND";
  auftragId?: number;
  auftraege: { id: number; text: string }[];
}) {
  const [stand, aktion, laeuft] = useActionState<FormStand, FormData>(sendungAnlegen, {});
  return (
    <form action={aktion} className="grid max-w-2xl grid-cols-1 gap-4 [&>*]:min-w-0">
      {stand.fehler && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {stand.fehler}
        </p>
      )}
      <div className="grid gap-1.5">
        <Label htmlFor="nummer">Sendungsnummer</Label>
        <Input id="nummer" name="nummer" required autoComplete="off" autoCapitalize="characters" inputMode="text" className="h-11 text-[17px] md:text-sm" placeholder="z. B. 00340434161234567890" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
        <div className="grid gap-1.5">
          <Label htmlFor="dienst">Paketdienst</Label>
          <select id="dienst" name="dienst" defaultValue="auto" className={FELD}>
            {DIENSTE.map(([w, n]) => (
              <option key={w} value={w}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="richtung">Richtung</Label>
          <select id="richtung" name="richtung" defaultValue={richtung} className={FELD}>
            <option value="EINGEHEND">Kommt zu mir</option>
            <option value="AUSGEHEND">Geht an einen Kunden</option>
          </select>
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="titel">Bezeichnung</Label>
        <Input id="titel" name="titel" maxLength={120} className="h-11 text-[17px] md:text-sm" placeholder="z. B. Makito – Kugelschreiber" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 [&>*]:min-w-0">
        <div className="grid gap-1.5">
          <Label htmlFor="ankunft">Ankunft (falls bekannt)</Label>
          <Input id="ankunft" name="ankunft" type="date" className="h-11 min-w-0 text-[17px] md:text-sm" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="auftragId">Auftrag (optional)</Label>
          <select id="auftragId" name="auftragId" defaultValue={auftragId ?? ""} className={FELD}>
            <option value="">– keiner –</option>
            {auftraege.map((a) => (
              <option key={a.id} value={a.id}>
                {a.text}
              </option>
            ))}
          </select>
        </div>
      </div>
      <Button type="submit" size="lg" disabled={laeuft} className="h-[50px] rounded-xl text-[17px] font-semibold">
        {laeuft ? "Speichert …" : "Paket eintragen"}
      </Button>
    </form>
  );
}
