-- Mail-Regeln: Posteingang in Ordner sortieren, mit Protokoll
-- CreateEnum
CREATE TYPE "MailRegelFeld" AS ENUM ('ADRESSE', 'DOMAIN', 'BETREFF');

-- CreateEnum
CREATE TYPE "MailRegelStatus" AS ENUM ('VORSCHLAG', 'AUTOMATISCH', 'ABGELEHNT');

-- CreateTable
CREATE TABLE "mail_regel" (
    "id" SERIAL NOT NULL,
    "feld" "MailRegelFeld" NOT NULL,
    "wert" TEXT NOT NULL,
    "zielOrdner" TEXT NOT NULL,
    "status" "MailRegelStatus" NOT NULL DEFAULT 'VORSCHLAG',
    "belegtAnzahl" INTEGER NOT NULL DEFAULT 0,
    "belegtGesamt" INTEGER NOT NULL DEFAULT 0,
    "treffer" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mail_regel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mail_verschiebung" (
    "id" SERIAL NOT NULL,
    "regelId" INTEGER,
    "messageId" TEXT,
    "absender" TEXT NOT NULL,
    "betreff" TEXT NOT NULL,
    "von" TEXT NOT NULL,
    "nach" TEXT NOT NULL,
    "uid" INTEGER,
    "rueckgaengig" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mail_verschiebung_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "mail_regel_status_idx" ON "mail_regel"("status");

-- CreateIndex
CREATE UNIQUE INDEX "mail_regel_feld_wert_key" ON "mail_regel"("feld", "wert");

-- CreateIndex
CREATE INDEX "mail_verschiebung_createdAt_idx" ON "mail_verschiebung"("createdAt");

-- AddForeignKey
ALTER TABLE "mail_verschiebung" ADD CONSTRAINT "mail_verschiebung_regelId_fkey" FOREIGN KEY ("regelId") REFERENCES "mail_regel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

