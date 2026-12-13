import "server-only";
import { prisma } from "@/lib/db";
import { KALKULATION_START, type Kalkulation } from "./kalkulation";

export async function kalkulationLaden(): Promise<Kalkulation> {
  const k = await prisma.kalkulation.findUnique({ where: { id: 1 } });
  if (!k) return KALKULATION_START;
  return { fixkostenCent: k.fixkostenCent, privatCent: k.privatCent, stundenProJahr: k.stundenProJahr, aufschlagProzent: k.aufschlagProzent };
}
