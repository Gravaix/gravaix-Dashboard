import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Farbtöne des Stils „dunkel & edel“: rot = dringend/Deadline, gold = Geld/Gravaix,
// blau = Mails, grün = erledigt/Belege, lila = Lager/Kalender.

export type Ton = "rot" | "gold" | "blau" | "gruen" | "lila" | "grau";

export const TON_KLASSE: Record<Ton, string> = {
  rot: "bg-ton-rot/12 text-ton-rot",
  gold: "bg-ton-gold/12 text-ton-gold",
  blau: "bg-ton-blau/12 text-ton-blau",
  gruen: "bg-ton-gruen/12 text-ton-gruen",
  lila: "bg-ton-lila/12 text-ton-lila",
  grau: "bg-muted text-muted-foreground",
};

/** Farbiges Symbol-Kästchen, z. B. rot für Deadlines, blau für Mails. */
export function Symbol({ icon: Icon, ton, gross, className }: { icon: LucideIcon; ton: Ton; gross?: boolean; className?: string }) {
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-[9px]", gross ? "size-9" : "size-8", TON_KLASSE[ton], className)}>
      <Icon className="size-4" />
    </span>
  );
}

/** Kleines farbiges Schild, z. B. „dringend“ oder „Lasergrafics“. */
export function Marke({ ton, children, className }: { ton: Ton; children: React.ReactNode; className?: string }) {
  return <span className={cn("inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", TON_KLASSE[ton], className)}>{children}</span>;
}

/** Kreis mit Initialen – die Farbe bleibt pro Name gleich. */
export function Initialen({ name, className }: { name: string; className?: string }) {
  const teile = name.replace(/["'„“()]/g, "").split(/[\s.@_-]+/).filter(Boolean);
  const text = ((teile[0]?.[0] ?? "?") + (teile[1]?.[0] ?? "")).toUpperCase();
  const toene: Ton[] = ["blau", "lila", "gruen", "gold", "rot"];
  let h = 0;
  for (const z of name.toLowerCase()) h = (h * 31 + z.charCodeAt(0)) >>> 0;
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold", TON_KLASSE[toene[h % toene.length]], className)} aria-hidden>
      {text}
    </span>
  );
}
