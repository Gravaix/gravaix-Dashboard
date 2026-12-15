"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Knopf, der einen Freigabe-Link in die Zwischenablage legt. */
export function LinkKopieren({ link }: { link: string }) {
  const [kopiert, setKopiert] = useState(false);
  const kopieren = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setKopiert(true);
      setTimeout(() => setKopiert(false), 2000);
    } catch {
      prompt("Link kopieren:", link);
    }
  };
  return (
    <Button type="button" variant="outline" size="sm" className="h-9" onClick={kopieren}>
      {kopiert ? <Check /> : <Copy />}
      {kopiert ? "Kopiert" : "Link kopieren"}
    </Button>
  );
}
