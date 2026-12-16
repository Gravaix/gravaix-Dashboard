-- Kostenübersicht: Lieferant und Kategorien je Ausgabe, dazu Celianos Einordnung
ALTER TABLE "lexware_zahl" ADD COLUMN "lieferant" TEXT,
ADD COLUMN "posten" JSONB;

CREATE TABLE "kosten_posten" (
    "schluessel" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "art" TEXT,
    "rhythmus" INTEGER,
    "manuellCent" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kosten_posten_pkey" PRIMARY KEY ("schluessel")
);
