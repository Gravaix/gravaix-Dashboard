-- Pakete: Sendungen aus Mails (Worker) und von Hand
-- CreateEnum
CREATE TYPE "Paketdienst" AS ENUM ('DHL', 'DPD', 'GLS', 'HERMES', 'UPS', 'FEDEX', 'AMAZON', 'SONSTIGE');

-- CreateEnum
CREATE TYPE "SendungRichtung" AS ENUM ('EINGEHEND', 'AUSGEHEND');

-- CreateEnum
CREATE TYPE "SendungStatus" AS ENUM ('ANGEKUENDIGT', 'UNTERWEGS', 'HEUTE', 'ABHOLBEREIT', 'PROBLEM', 'ZUGESTELLT');

-- CreateTable
CREATE TABLE "sendung" (
    "id" SERIAL NOT NULL,
    "dienst" "Paketdienst" NOT NULL,
    "nummer" TEXT NOT NULL,
    "richtung" "SendungRichtung" NOT NULL DEFAULT 'EINGEHEND',
    "titel" TEXT NOT NULL,
    "status" "SendungStatus" NOT NULL DEFAULT 'ANGEKUENDIGT',
    "ankunft" DATE,
    "ankunftBis" DATE,
    "link" TEXT,
    "meldung" TEXT,
    "meldungAm" TIMESTAMP(3),
    "vonHand" BOOLEAN NOT NULL DEFAULT false,
    "ausgeblendet" BOOLEAN NOT NULL DEFAULT false,
    "auftragId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sendung_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sendung_mail" (
    "id" SERIAL NOT NULL,
    "mailId" TEXT NOT NULL,
    "sendungId" INTEGER,
    "ordner" TEXT NOT NULL,
    "uid" INTEGER NOT NULL,
    "betreff" TEXT NOT NULL,
    "datum" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sendung_mail_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sendung_ausgeblendet_status_ankunft_idx" ON "sendung"("ausgeblendet", "status", "ankunft");

-- CreateIndex
CREATE UNIQUE INDEX "sendung_dienst_nummer_key" ON "sendung"("dienst", "nummer");

-- CreateIndex
CREATE INDEX "sendung_mail_mailId_idx" ON "sendung_mail"("mailId");

-- CreateIndex
CREATE UNIQUE INDEX "sendung_mail_mailId_sendungId_key" ON "sendung_mail"("mailId", "sendungId");

-- AddForeignKey
ALTER TABLE "sendung" ADD CONSTRAINT "sendung_auftragId_fkey" FOREIGN KEY ("auftragId") REFERENCES "auftrag"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sendung_mail" ADD CONSTRAINT "sendung_mail_sendungId_fkey" FOREIGN KEY ("sendungId") REFERENCES "sendung"("id") ON DELETE CASCADE ON UPDATE CASCADE;

