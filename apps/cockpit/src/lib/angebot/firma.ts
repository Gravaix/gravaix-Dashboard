import "server-only";
import type { Firmendaten } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";

export type Firma = Omit<Firmendaten, "id" | "updatedAt">;

export const FIRMA_LEER: Firma = {
  name: "Gravaix Lasermanufaktur",
  inhaber: "",
  strasse: "",
  plzOrt: "",
  telefon: "",
  email: "",
  web: "",
  steuernummer: "",
  ustId: "",
  bank: "",
  iban: "",
  bic: "",
};

/** Firmendaten für Briefkopf und Fußzeile; leer, solange unter Einstellungen nichts eingetragen ist. */
export async function firmendatenLaden(): Promise<Firma> {
  const f = await prisma.firmendaten.findUnique({ where: { id: 1 } });
  if (!f) return FIRMA_LEER;
  return Object.fromEntries((Object.keys(FIRMA_LEER) as (keyof Firma)[]).map((k) => [k, f[k]])) as Firma;
}

/** Fehlt noch etwas, das auf ein Angebot gehört? */
export function firmaUnvollstaendig(f: Firma) {
  return !f.strasse || !f.plzOrt || !f.email;
}
