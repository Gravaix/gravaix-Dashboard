-- Rechnungsbetrag aus dem PDF für die Belegliste
ALTER TABLE "beleg" ADD COLUMN "betragCent" INTEGER,
ADD COLUMN "waehrung" TEXT,
ADD COLUMN "betragGeprueft" BOOLEAN NOT NULL DEFAULT false;
