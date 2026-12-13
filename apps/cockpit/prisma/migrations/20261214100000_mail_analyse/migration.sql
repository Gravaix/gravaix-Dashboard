-- CreateEnum
CREATE TYPE "MailAnalyseStatus" AS ENUM ('NEU', 'UEBERNOMMEN', 'VERWORFEN', 'KEINE_ANFRAGE');

-- CreateTable
CREATE TABLE "mail_analyse" (
    "id" SERIAL NOT NULL,
    "messageId" TEXT NOT NULL,
    "ordner" TEXT NOT NULL,
    "uid" INTEGER NOT NULL,
    "absender" TEXT NOT NULL,
    "absenderName" TEXT NOT NULL,
    "betreff" TEXT NOT NULL,
    "datum" TIMESTAMP(3),
    "istAnfrage" BOOLEAN NOT NULL,
    "zusammenfassung" TEXT NOT NULL,
    "kunde" TEXT,
    "firma" TEXT,
    "produkt" TEXT,
    "menge" INTEGER,
    "gravur" TEXT,
    "deadline" DATE,
    "status" "MailAnalyseStatus" NOT NULL,
    "auftragId" INTEGER,
    "modell" TEXT NOT NULL,
    "tokensEin" INTEGER NOT NULL,
    "tokensAus" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mail_analyse_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "mail_analyse_messageId_key" ON "mail_analyse"("messageId");

-- CreateIndex
CREATE INDEX "mail_analyse_status_idx" ON "mail_analyse"("status");

-- CreateIndex
CREATE INDEX "mail_analyse_createdAt_idx" ON "mail_analyse"("createdAt");

