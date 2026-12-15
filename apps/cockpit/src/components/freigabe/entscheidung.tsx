"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { PencilLine, Send, X } from "lucide-react";
import { type EntscheidungStand, freigabeEntscheiden } from "@/app/f/[token]/actions";
import { SchiebeRegler } from "@/components/freigabe/schiebe-regler";

/** Kunde: grün schieben = freigeben, roter Knopf = Änderung mit Textfeld. Helles Design (Kundenseite). */
export function Entscheidung({ token }: { token: string }) {
  const [stand, ausfuehren, laeuft] = useActionState<EntscheidungStand, FormData>(freigabeEntscheiden, {});
  const [aenderung, setAenderung] = useState(false);
  const [kommentar, setKommentar] = useState("");
  const nameRef = useRef<HTMLInputElement>(null);
  // Neuer Versuch = neuer Regler (springt nach einem Fehler zurück an den Anfang)
  const [versuch, setVersuch] = useState(0);

  const senden = (entscheidung: "FREIGEBEN" | "AENDERUNG") => {
    const daten = new FormData();
    daten.set("token", token);
    daten.set("entscheidung", entscheidung);
    daten.set("name", nameRef.current?.value ?? "");
    daten.set("kommentar", entscheidung === "AENDERUNG" ? kommentar : "");
    // Das Schieben ist die Bestätigung „geprüft“ (Text darüber)
    if (entscheidung === "FREIGEBEN") daten.set("geprueft", "on");
    setVersuch((v) => v + 1);
    startTransition(() => ausfuehren(daten));
  };

  if (stand.erledigt) return null; // Seite zeigt gleich das Ergebnis

  return (
    <section className="grid gap-5 rounded-3xl bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_rgba(0,0,0,0.06)] ring-1 ring-neutral-200/70 md:p-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-neutral-900">Gravur freigeben</h2>
        <p className="mt-1 text-sm text-neutral-500">Bitte prüfen Sie alles genau – besonders Namen, Zahlen, Schreibweise und Anordnung.</p>
      </div>

      <label className="grid gap-1.5">
        <span className="text-sm font-medium text-neutral-700">Ihr Name <span className="font-normal text-neutral-400">(optional)</span></span>
        <input
          ref={nameRef}
          name="name"
          autoComplete="name"
          maxLength={120}
          className="h-12 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 text-base text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-neutral-400 focus:bg-white"
          placeholder="Vor- und Nachname"
        />
      </label>

      {!aenderung && (
        <div className="grid gap-2">
          <SchiebeRegler key={versuch} text="Zum Freigeben schieben" laeuft={laeuft} onFertig={() => senden("FREIGEBEN")} />
          <p className="px-2 text-center text-xs leading-relaxed text-neutral-500">
            Mit dem Schieben bestätigen Sie, dass Text, Schreibweise und Position geprüft sind. Gravuren sind dauerhaft und lassen sich nach der Fertigung
            nicht mehr ändern.
          </p>
        </div>
      )}

      {!aenderung ? (
        <>
          <div className="flex items-center gap-3 text-xs text-neutral-400">
            <span className="h-px flex-1 bg-neutral-200" /> oder <span className="h-px flex-1 bg-neutral-200" />
          </div>
          <button
            type="button"
            disabled={laeuft}
            onClick={() => setAenderung(true)}
            className="flex h-14 items-center justify-center gap-2 rounded-full border-2 border-red-500 bg-white text-[15px] font-semibold text-red-600 transition hover:bg-red-50 active:scale-[0.99] disabled:opacity-50"
          >
            <PencilLine className="size-5" /> Änderung gewünscht
          </button>
        </>
      ) : (
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            senden("AENDERUNG");
          }}
        >
          <label className="grid gap-1.5">
            <span className="text-sm font-medium text-red-700">Was soll geändert werden?</span>
            <textarea
              autoFocus
              required
              rows={4}
              maxLength={4000}
              value={kommentar}
              onChange={(e) => setKommentar(e.target.value)}
              placeholder="z. B. Bitte „Müller“ mit ü statt ue, Logo etwas größer"
              className="rounded-2xl border-2 border-red-200 bg-red-50/40 px-4 py-3 text-base text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-red-400 focus:bg-white"
            />
          </label>
          <div className="grid grid-cols-[auto_1fr] gap-2">
            <button
              type="button"
              onClick={() => setAenderung(false)}
              className="flex h-14 items-center justify-center gap-1.5 rounded-full px-5 text-[15px] font-medium text-neutral-500 hover:bg-neutral-100"
            >
              <X className="size-4" /> Zurück
            </button>
            <button
              type="submit"
              disabled={laeuft || !kommentar.trim()}
              className="flex h-14 items-center justify-center gap-2 rounded-full bg-red-600 text-[15px] font-semibold text-white shadow-sm transition hover:bg-red-700 active:scale-[0.99] disabled:opacity-50"
            >
              <Send className="size-4" /> {laeuft ? "Wird gesendet …" : "Absenden"}
            </button>
          </div>
        </form>
      )}

      {stand.fehler && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {stand.fehler}
        </p>
      )}
    </section>
  );
}
