-- CreateTable
CREATE TABLE "firmendaten" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "name" TEXT NOT NULL DEFAULT 'Gravaix Lasermanufaktur',
    "inhaber" TEXT NOT NULL DEFAULT '',
    "strasse" TEXT NOT NULL DEFAULT '',
    "plzOrt" TEXT NOT NULL DEFAULT '',
    "telefon" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL DEFAULT '',
    "web" TEXT NOT NULL DEFAULT '',
    "steuernummer" TEXT NOT NULL DEFAULT '',
    "ustId" TEXT NOT NULL DEFAULT '',
    "bank" TEXT NOT NULL DEFAULT '',
    "iban" TEXT NOT NULL DEFAULT '',
    "bic" TEXT NOT NULL DEFAULT '',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "firmendaten_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "angebot" (
    "id" SERIAL NOT NULL,
    "nummer" TEXT NOT NULL,
    "auftragId" INTEGER,
    "kunde" TEXT NOT NULL,
    "kundeAdresse" TEXT,
    "datum" DATE NOT NULL,
    "gueltigBis" DATE NOT NULL,
    "mwstSatz" INTEGER,
    "positionen" JSONB NOT NULL,
    "einleitung" TEXT,
    "schluss" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "angebot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "angebot_nummer_key" ON "angebot"("nummer");

-- CreateIndex
CREATE INDEX "angebot_auftragId_idx" ON "angebot"("auftragId");

-- AddForeignKey
ALTER TABLE "angebot" ADD CONSTRAINT "angebot_auftragId_fkey" FOREIGN KEY ("auftragId") REFERENCES "auftrag"("id") ON DELETE SET NULL ON UPDATE CASCADE;

