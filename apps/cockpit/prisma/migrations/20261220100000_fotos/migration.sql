-- CreateEnum
CREATE TYPE "DateiArt" AS ENUM ('VORLAGE', 'FOTO');

-- AlterTable
ALTER TABLE "auftrag_datei" ADD COLUMN     "art" "DateiArt" NOT NULL DEFAULT 'VORLAGE',
ADD COLUMN     "vorschau" BYTEA;

-- CreateIndex
CREATE INDEX "auftrag_datei_art_createdAt_idx" ON "auftrag_datei"("art", "createdAt");

