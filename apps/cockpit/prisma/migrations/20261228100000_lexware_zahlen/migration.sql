-- Einnahmen und Ausgaben aus Lexware für „Ziele & Umsatz“ (nur Beträge, keine Namen)
CREATE TABLE "lexware_zahl" (
    "id" TEXT NOT NULL,
    "typ" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "jahr" INTEGER NOT NULL,
    "monat" INTEGER NOT NULL,
    "bruttoCent" INTEGER NOT NULL,
    "nettoCent" INTEGER NOT NULL,
    "offenCent" INTEGER NOT NULL DEFAULT 0,
    "geaendert" TEXT NOT NULL,

    CONSTRAINT "lexware_zahl_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "lexware_zahl_jahr_monat_idx" ON "lexware_zahl"("jahr", "monat");
