import { Brand } from "@/components/brand";
import { LogoutButton } from "@/components/logout-button";
import { BottomNav, SideNav } from "@/components/nav";
import { requireUser } from "@/lib/session";

export default async function CockpitLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();

  return (
    <div className="flex min-h-dvh flex-1">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-y-auto border-r border-border bg-card/60 p-3 md:flex">
        <div className="px-2 pb-6 pt-3">
          <Brand />
        </div>
        <SideNav />
        <div className="mt-auto pt-4">
          <p className="truncate px-3 pb-1 text-xs text-muted-foreground">{user.name || user.email}</p>
          <LogoutButton />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Am Handy keine eigene Kopfzeile: jede Seite hat ihre große Überschrift. */}
        <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-[calc(env(safe-area-inset-bottom)+5.5rem)] pt-[calc(env(safe-area-inset-top)+0.75rem)] md:max-w-5xl md:px-8 md:py-10">
          {children}
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
