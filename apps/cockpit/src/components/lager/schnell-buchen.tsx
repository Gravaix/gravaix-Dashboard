import { Minus, Plus } from "lucide-react";
import { bestandBuchen } from "@/app/(cockpit)/lager/actions";
import { Button } from "@/components/ui/button";

/** −1 / +1 direkt in der Liste – für den schnellen Griff ins Regal. */
export function SchnellBuchen({ id, bestand, einheit }: { id: number; bestand: number; einheit: string }) {
  return (
    <div className="flex items-center gap-1">
      <form action={bestandBuchen}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="menge" value="1" />
        <input type="hidden" name="richtung" value="ab" />
        <input type="hidden" name="grund" value="Verbraucht" />
        <Button type="submit" variant="outline" size="icon" className="size-9" disabled={bestand === 0} aria-label={`1 ${einheit} verbraucht`}>
          <Minus />
        </Button>
      </form>
      <form action={bestandBuchen}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="menge" value="1" />
        <input type="hidden" name="richtung" value="zu" />
        <input type="hidden" name="grund" value="Zugang" />
        <Button type="submit" variant="outline" size="icon" className="size-9" aria-label={`1 ${einheit} dazu`}>
          <Plus />
        </Button>
      </form>
    </div>
  );
}
