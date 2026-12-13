import Link from "next/link";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";

export default function NichtGefunden() {
  return (
    <main className="flex min-h-dvh flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
      <Brand />
      <div>
        <p className="text-5xl font-bold tracking-tight text-brand">404</p>
        <h1 className="mt-2 text-lg font-semibold">Seite nicht gefunden</h1>
        <p className="mt-1 text-sm text-muted-foreground">Die Mail, der Auftrag oder die Seite gibt es (hier) nicht mehr.</p>
      </div>
      <Button render={<Link href="/" />} nativeButton={false}>
        Zur Übersicht
      </Button>
    </main>
  );
}
