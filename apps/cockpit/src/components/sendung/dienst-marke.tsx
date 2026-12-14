import type { Paketdienst } from "@/generated/prisma/browser";
import { DIENST_FARBE, dienstName } from "@/lib/sendung/anzeige";

/** Kleines Kürzel in den Farben des Paketdienstes, links in Listen. */
export function DienstMarke({ dienst }: { dienst: Paketdienst }) {
  const f = DIENST_FARBE[dienst];
  return (
    <span
      className="grid size-[30px] shrink-0 place-items-center rounded-[7px] text-[11px] font-extrabold tracking-tight"
      style={{ backgroundColor: f.bg, color: f.fg }}
      title={dienstName(dienst)}
      aria-hidden
    >
      {f.kurz}
    </span>
  );
}
