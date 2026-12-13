-- CreateEnum
CREATE TYPE "FreigabeStatus" AS ENUM ('OFFEN', 'FREIGEGEBEN', 'AENDERUNG', 'ERSETZT');

-- CreateTable
CREATE TABLE "freigabe" (
    "id" SERIAL NOT NULL,
    "auftragId" INTEGER NOT NULL,
    "token" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "produkt" TEXT,
    "menge" INTEGER,
    "gravurtext" TEXT,
    "hinweis" TEXT,
    "dateiIds" INTEGER[],
    "status" "FreigabeStatus" NOT NULL DEFAULT 'OFFEN',
    "gueltigBis" TIMESTAMP(3) NOT NULL,
    "entschiedenAm" TIMESTAMP(3),
    "kundeName" TEXT,
    "kommentar" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "freigabe_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "freigabe_token_key" ON "freigabe"("token");

-- CreateIndex
CREATE INDEX "freigabe_status_idx" ON "freigabe"("status");

-- CreateIndex
CREATE UNIQUE INDEX "freigabe_auftragId_version_key" ON "freigabe"("auftragId", "version");

-- AddForeignKey
ALTER TABLE "freigabe" ADD CONSTRAINT "freigabe_auftragId_fkey" FOREIGN KEY ("auftragId") REFERENCES "auftrag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

