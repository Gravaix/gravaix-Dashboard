export function Brand() {
  return (
    <div className="flex items-center gap-2.5 leading-tight">
      <div className="grid size-8 place-items-center rounded-[10px] bg-brand text-[15px] font-bold text-brand-foreground shadow-[0_0_20px_-4px] shadow-brand/50">
        G
      </div>
      <div>
        <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-brand">Gravaix</div>
        <div className="text-[15px] font-semibold tracking-tight">Cockpit</div>
      </div>
    </div>
  );
}
