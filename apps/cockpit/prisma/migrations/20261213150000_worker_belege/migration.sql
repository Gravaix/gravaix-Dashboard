-- Worker: Rechnungs-PDFs für Lexware und Lebenszeichen der Hintergrundjobs
CREATE TYPE "BelegStatus" AS ENUM ('OFFEN', 'ERLEDIGT', 'IGNORIERT');

CREATE TABLE "beleg" (
    "id" SERIAL NOT NULL,
    "mailId" TEXT NOT NULL,
    "anhangNr" INTEGER NOT NULL,
    "dateiname" TEXT NOT NULL,
    "groesse" INTEGER NOT NULL,
    "absender" TEXT NOT NULL,
    "betreff" TEXT NOT NULL,
    "datum" TIMESTAMP(3) NOT NULL,
    "ordner" TEXT NOT NULL,
    "uid" INTEGER NOT NULL,
    "status" "BelegStatus" NOT NULL DEFAULT 'OFFEN',
    "erledigtAm" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "beleg_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "beleg_mailId_anhangNr_key" ON "beleg"("mailId", "anhangNr");
CREATE INDEX "beleg_status_datum_idx" ON "beleg"("status", "datum");

CREATE TABLE "worker_job" (
    "name" TEXT NOT NULL,
    "letzterLauf" TIMESTAMP(3) NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "meldung" TEXT,
    "dauerMs" INTEGER NOT NULL,

    CONSTRAINT "worker_job_pkey" PRIMARY KEY ("name")
);
