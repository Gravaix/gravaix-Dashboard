import Link from "next/link";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Listen im Stil der iPhone-Einstellungen: weiße (abends dunkle) Gruppe auf grauem Grund,
// feine Trennlinien ab dem Text, rechts Wert und Pfeil. Das ist der Grundbaustein aller Seiten.

/** Graue Überschrift über einer Gruppe, z. B. „JETZT ERLEDIGEN“. */
export function GruppenTitel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <h2 className={cn("px-4 pb-1.5 text-[13px] uppercase tracking-wide text-muted-foreground", className)}>{children}</h2>;
}

/** Eine Gruppe von Zeilen mit optionaler Überschrift und Fußnote. */
export function Gruppe({
  titel,
  fuss,
  children,
  className,
}: {
  titel?: React.ReactNode;
  fuss?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("mb-7", className)}>
      {titel && <GruppenTitel>{titel}</GruppenTitel>}
      <ul className="overflow-hidden rounded-xl bg-card [&>li:not(:first-child)_.trenner]:border-t">{children}</ul>
      {fuss && <p className="px-4 pt-1.5 text-[13px] text-muted-foreground">{fuss}</p>}
    </section>
  );
}

/** Farbiges Kästchen links in einer Zeile, wie bei den iPhone-Einstellungen. */
export function ZeilenSymbol({ icon: Icon, farbe }: { icon: LucideIcon; farbe: string }) {
  return (
    <span className={cn("grid size-[30px] shrink-0 place-items-center rounded-[7px] text-white", farbe)} aria-hidden>
      <Icon className="size-[17px]" strokeWidth={2.2} />
    </span>
  );
}

const ZEILE = "flex min-h-11 items-center gap-3 pl-4 text-[17px] leading-snug";

/** Eine Zeile: Titel, darunter grauer Text, rechts ein Wert. Mit `href` antippbar (Pfeil). */
export function Zeile({
  href,
  titel,
  unter,
  unterKlasse,
  wert,
  wertKlasse,
  links,
  punkt,
  pfeil = !!href,
  className,
}: {
  href?: string;
  titel: React.ReactNode;
  unter?: React.ReactNode;
  unterKlasse?: string;
  wert?: React.ReactNode;
  wertKlasse?: string;
  /** Symbol oder Bild links (z. B. ZeilenSymbol). */
  links?: React.ReactNode;
  /** Kleiner farbiger Punkt links, z. B. bg-destructive für dringend. */
  punkt?: string;
  pfeil?: boolean;
  className?: string;
}) {
  const inhalt = (
    <>
      {punkt && <span className={cn("size-2 shrink-0 rounded-full", punkt)} aria-hidden />}
      {links}
      <span className="trenner flex min-h-11 min-w-0 flex-1 items-center gap-2 border-border py-2.5 pr-4">
        <span className="min-w-0 flex-1">
          <span className="block break-words">{titel}</span>
          {unter && <span className={cn("block truncate text-[15px] text-muted-foreground", unterKlasse)}>{unter}</span>}
        </span>
        {wert !== undefined && wert !== null && wert !== "" && (
          <span className={cn("max-w-[62%] shrink-0 truncate text-right text-muted-foreground tabular-nums", wertKlasse)}>{wert}</span>
        )}
        {pfeil && <ChevronRight className="size-4 shrink-0 text-muted-foreground/50" strokeWidth={2.6} aria-hidden />}
      </span>
    </>
  );
  return (
    <li>
      {href ? (
        <Link href={href} className={cn(ZEILE, "transition-colors active:bg-muted hover:bg-muted/60", className)}>
          {inhalt}
        </Link>
      ) : (
        <div className={cn(ZEILE, className)}>{inhalt}</div>
      )}
    </li>
  );
}

/** Graue Zeile für leere Gruppen. */
export function LeereZeile({ children }: { children: React.ReactNode }) {
  return (
    <li className="px-4 py-3 text-[15px] text-muted-foreground">{children}</li>
  );
}

/** Umschalter wie bei iOS (Segmented Control) – jede Wahl ist ein Link. */
export function Umschalter({ optionen, aktiv }: { optionen: { wert: string; name: string; href: string }[]; aktiv: string }) {
  return (
    <nav className="mb-6 flex rounded-[9px] bg-muted p-0.5" aria-label="Ansicht">
      {optionen.map((o) => (
        <Link
          key={o.wert}
          href={o.href}
          aria-current={o.wert === aktiv ? "page" : undefined}
          className="flex h-8 flex-1 items-center justify-center rounded-[7px] text-[13px] font-medium text-foreground/80 transition-colors aria-[current=page]:bg-card aria-[current=page]:font-semibold aria-[current=page]:text-foreground aria-[current=page]:shadow-sm"
        >
          {o.name}
        </Link>
      ))}
    </nav>
  );
}

/** Runder Plus-Knopf oben rechts. */
export function PlusKnopf({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-85"
    >
      <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" aria-hidden>
        <path d="M12 5v14M5 12h14" />
      </svg>
    </Link>
  );
}

/** Textlink oben in der Kopfzeile, z. B. „Rechner“. */
export function KopfLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center px-1 text-[17px] text-brand hover:opacity-80">
      {children}
    </Link>
  );
}

/** Runder Knopf oben rechts mit eigenem Symbol, z. B. Stift für „Neue Mail“. */
export function KreisKnopf({ href, label, icon: Icon }: { href: string; label: string; icon: LucideIcon }) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-85"
    >
      <Icon className="size-[18px]" strokeWidth={2.3} aria-hidden />
    </Link>
  );
}
