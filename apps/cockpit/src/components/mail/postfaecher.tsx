import Link from "next/link";
import { Archive, FileText, Flag, Folder, Inbox, MailQuestion, Receipt, Send, ShieldAlert, Sparkles, Trash2, Wand2, type LucideIcon } from "lucide-react";
import { Gruppe, Zeile } from "@/components/liste";
import type { Ordner } from "@/lib/mail/imap";
import { mailLink } from "@/lib/mail/format";
import { cn } from "@/lib/utils";

// Postfächer wie in Apple Mail: oben Posteingang und die Ansichten, darunter die Ordner,
// unten die Werkzeuge. Am Handy als eigene Seite (/mails/postfaecher), am Mac als Spalte links.

const SPEZIAL_SYMBOL: Record<string, LucideIcon> = {
  "\\Inbox": Inbox,
  "\\Sent": Send,
  "\\Drafts": FileText,
  "\\Junk": ShieldAlert,
  "\\Trash": Trash2,
  "\\Archive": Archive,
};

type Eintrag = { href: string; name: string; icon: LucideIcon; farbe: string; zahl?: number; tiefe?: number; aktiv?: boolean };

function eintraege(ordner: Ordner[], aktiv: string, anfragen: number) {
  const posteingang = ordner.find((o) => o.spezial === "\\Inbox");
  const oben: Eintrag[] = [
    { href: mailLink(posteingang?.pfad ?? "INBOX"), name: "Posteingang", icon: Inbox, farbe: "text-ton-blau", zahl: posteingang?.ungelesen, aktiv: aktiv === (posteingang?.pfad ?? "INBOX") },
    { href: "/mails?ansicht=unbeantwortet", name: "Unbeantwortet", icon: MailQuestion, farbe: "text-[#FF9500]", aktiv: aktiv === "ansicht:unbeantwortet" },
    { href: "/mails?ansicht=markiert", name: "Markiert", icon: Flag, farbe: "text-[#FF9500]", aktiv: aktiv === "ansicht:markiert" },
    { href: "/mails/anfragen", name: "Anfragen (KI)", icon: Sparkles, farbe: "text-ton-lila", zahl: anfragen },
  ];
  const mitte: Eintrag[] = ordner
    .filter((o) => o.spezial !== "\\Inbox")
    .map((o) => ({
      href: mailLink(o.pfad),
      name: o.name,
      icon: (o.spezial && SPEZIAL_SYMBOL[o.spezial]) || Folder,
      farbe: "text-ton-blau",
      zahl: o.ungelesen,
      tiefe: o.tiefe,
      aktiv: o.pfad === aktiv,
    }));
  const unten: Eintrag[] = [
    { href: "/belege", name: "Belege für Lexware", icon: Receipt, farbe: "text-ton-gruen" },
    { href: "/mails/regeln", name: "Mail-Regeln", icon: Wand2, farbe: "text-ton-gold" },
  ];
  return { oben, mitte, unten };
}

/** Handy: ganze Seite mit drei Gruppen. */
export function PostfachListe({ ordner, anfragen }: { ordner: Ordner[]; anfragen: number }) {
  const { oben, mitte, unten } = eintraege(ordner, "", anfragen);
  const zeile = (e: Eintrag) => (
    <Zeile
      key={e.href}
      href={e.href}
      titel={e.name}
      wert={e.zahl ? e.zahl : undefined}
      links={<e.icon className={cn("size-[22px] shrink-0", e.farbe)} strokeWidth={1.9} style={e.tiefe ? { marginLeft: `${e.tiefe * 1.25}rem` } : undefined} />}
    />
  );
  return (
    <>
      <Gruppe>{oben.map(zeile)}</Gruppe>
      <Gruppe titel="Ordner">{mitte.map(zeile)}</Gruppe>
      <Gruppe titel="Werkzeuge">{unten.map(zeile)}</Gruppe>
    </>
  );
}

/** Mac: schmale Spalte links, gleiche Gruppen, kleiner. */
export function PostfachSpalte({ ordner, aktiv, anfragen }: { ordner: Ordner[]; aktiv: string; anfragen: number }) {
  const { oben, mitte, unten } = eintraege(ordner, aktiv, anfragen);
  const gruppe = (titel: string | null, liste: Eintrag[]) => (
    <div className="mb-4">
      {titel && <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{titel}</p>}
      <nav className="grid gap-px">
        {liste.map((e) => (
          <Link
            key={e.href}
            href={e.href}
            aria-current={e.aktiv ? "page" : undefined}
            style={e.tiefe ? { paddingLeft: `${0.625 + e.tiefe * 0.9}rem` } : undefined}
            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-foreground/85 hover:bg-muted aria-[current=page]:bg-card aria-[current=page]:font-medium aria-[current=page]:text-foreground aria-[current=page]:shadow-sm"
          >
            <e.icon className={cn("size-4 shrink-0", e.farbe)} strokeWidth={2} />
            <span className="min-w-0 flex-1 truncate">{e.name}</span>
            {!!e.zahl && <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{e.zahl}</span>}
          </Link>
        ))}
      </nav>
    </div>
  );
  return (
    <aside className="hidden md:block">
      {gruppe(null, oben)}
      {gruppe("Ordner", mitte)}
      {gruppe("Werkzeuge", unten)}
    </aside>
  );
}
