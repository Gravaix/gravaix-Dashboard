// Arten der Plan-Termine – ohne Datenbank, darum auch im Browser nutzbar.
import type { PlanTerminArt } from "@/generated/prisma/enums";

export const ART_NAME: Record<PlanTerminArt, string> = {
  ZAHLUNG: "Zahlung",
  MEILENSTEIN: "Meilenstein",
  ERINNERUNG: "Erinnerung",
};

export const ARTEN = Object.entries(ART_NAME).map(([wert, name]) => ({ wert: wert as PlanTerminArt, name }));

export function istArt(wert: unknown): wert is PlanTerminArt {
  return typeof wert === "string" && wert in ART_NAME;
}
