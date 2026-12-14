"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { einstellungenLink, mehrLinks, tabs } from "@/components/nav-links";

function passt(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Welcher Punkt der Leiste unten leuchtet: alles aus „Mehr“ zählt zu „Mehr“. */
function aktiverTab(pathname: string) {
  const tab = tabs.find((t) => t.href !== "/mehr" && passt(pathname, t.href));
  return tab?.href ?? (pathname === "/" ? "/" : "/mehr");
}

/** Seitenleiste am Mac/Tablet. */
export function SideNav() {
  const pathname = usePathname();
  const links = [...tabs.filter((t) => t.href !== "/mehr"), ...mehrLinks, einstellungenLink];
  // Der längste passende Link gewinnt (/preise/rechner vor /preise).
  const aktiv = links.filter((l) => passt(pathname, l.href)).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  return (
    <nav className="flex flex-col gap-0.5">
      {links.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={aktiv === href ? "page" : undefined}
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] text-foreground/85 transition-colors hover:bg-muted",
            "aria-[current=page]:bg-muted aria-[current=page]:font-semibold aria-[current=page]:text-brand",
          )}
        >
          <Icon className="size-[18px]" />
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** Leiste unten am Handy: fünf Punkte, gut mit dem Daumen erreichbar. */
export function BottomNav() {
  const pathname = usePathname();
  const aktiv = aktiverTab(pathname);
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      <ul className="grid grid-cols-5">
        {tabs.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={aktiv === href ? "page" : undefined}
              className="flex min-h-[52px] flex-col items-center justify-center gap-0.5 pt-1 text-[10px] font-medium text-muted-foreground aria-[current=page]:text-brand"
            >
              <Icon className="size-6" strokeWidth={aktiv === href ? 2.2 : 1.7} />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
