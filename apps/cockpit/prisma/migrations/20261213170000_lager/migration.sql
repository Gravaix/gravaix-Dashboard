-- Lager: Artikel mit Mindestbestand und Verlauf der Buchungen
-- CreateEnum
CREATE TYPE "LagerKategorie" AS ENUM ('ROHLING', 'VERPACKUNG', 'ERSATZTEIL', 'SONSTIGES');

-- CreateTable
CREATE TABLE "lager_artikel" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "kategorie" "LagerKategorie" NOT NULL DEFAULT 'ROHLING',
    "einheit" TEXT NOT NULL DEFAULT 'Stück',
    "bestand" INTEGER NOT NULL DEFAULT 0,
    "mindestbestand" INTEGER NOT NULL DEFAULT 0,
    "lieferant" TEXT,
    "bestellLink" TEXT,
    "notiz" TEXT,
    "archiviert" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lager_artikel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lager_bewegung" (
    "id" SERIAL NOT NULL,
    "artikelId" INTEGER NOT NULL,
    "menge" INTEGER NOT NULL,
    "bestand" INTEGER NOT NULL,
    "grund" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lager_bewegung_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "lager_artikel_archiviert_kategorie_idx" ON "lager_artikel"("archiviert", "kategorie");

-- CreateIndex
CREATE INDEX "lager_bewegung_artikelId_createdAt_idx" ON "lager_bewegung"("artikelId", "createdAt");

-- AddForeignKey
ALTER TABLE "lager_bewegung" ADD CONSTRAINT "lager_bewegung_artikelId_fkey" FOREIGN KEY ("artikelId") REFERENCES "lager_artikel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

