import type { Metadata } from "next";
import { Gruppe, Zeile, ZeilenSymbol } from "@/components/liste";
import { AbmeldenZeile } from "@/components/logout-button";
import { einstellungenLink, mehrLinks } from "@/components/nav-links";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Mehr" };

export default async function MehrPage() {
  const user = await requireUser();
  const arbeit = mehrLinks.slice(0, 7);
  const betrieb = mehrLinks.slice(7);
  return (
    <>
      <h1 className="mb-5 px-1 pt-9 text-[34px] font-bold leading-tight tracking-tight">Mehr</h1>
      <Gruppe>
        {arbeit.map((l) => (
          <Zeile key={l.href} href={l.href} titel={l.label} links={<ZeilenSymbol icon={l.icon} farbe={l.farbe} />} />
        ))}
      </Gruppe>
      <Gruppe>
        {betrieb.map((l) => (
          <Zeile key={l.href} href={l.href} titel={l.label} links={<ZeilenSymbol icon={l.icon} farbe={l.farbe} />} />
        ))}
      </Gruppe>
      <Gruppe fuss={`Angemeldet als ${user.name || user.email}`}>
        <Zeile
          href={einstellungenLink.href}
          titel={einstellungenLink.label}
          links={<ZeilenSymbol icon={einstellungenLink.icon} farbe={einstellungenLink.farbe} />}
        />
        <AbmeldenZeile />
      </Gruppe>
    </>
  );
}
