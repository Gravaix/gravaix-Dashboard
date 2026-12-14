"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** Knopf, der die Sendungsnummer in die Zwischenablage legt. */
export function NummerKopieren({ nummer }: { nummer: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(nummer).then(() => {
          setOk(true);
          setTimeout(() => setOk(false), 1500);
        });
      }}
      className="grid size-10 place-items-center rounded-lg text-muted-foreground hover:bg-muted/60"
      aria-label={ok ? "Kopiert" : "Sendungsnummer kopieren"}
    >
      {ok ? <Check className="size-5 text-ton-gruen" /> : <Copy className="size-5" />}
    </button>
  );
}
