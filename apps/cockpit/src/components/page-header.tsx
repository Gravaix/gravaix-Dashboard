/**
 * Große Überschrift wie in iPhone-Apps. Knöpfe (children) stehen klein oben rechts,
 * damit die Überschrift die volle Breite bekommt.
 */
export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <header className="mb-5 md:mb-7">
      {children && <div className="-mb-1 flex min-h-9 flex-wrap items-center justify-end gap-x-3 gap-y-2">{children}</div>}
      {title && <h1 className="px-1 text-[34px] font-bold leading-tight tracking-tight">{title}</h1>}
      {description && <p className="px-1 text-[15px] text-muted-foreground">{description}</p>}
    </header>
  );
}

/** Platzhalter für Bereiche, die noch gebaut werden. */
export function ComingSoon({ children }: { children: React.ReactNode }) {
  return <div className="rounded-xl bg-card p-8 text-center text-[15px] text-muted-foreground">{children}</div>;
}
