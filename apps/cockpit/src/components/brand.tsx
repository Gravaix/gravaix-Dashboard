import { GravaixLogo } from "@/components/logo";

export function Brand() {
  return (
    <div className="w-44">
      <GravaixLogo className="h-auto w-full" />
      <div className="mt-2 text-[13px] font-medium text-muted-foreground">Cockpit</div>
    </div>
  );
}
