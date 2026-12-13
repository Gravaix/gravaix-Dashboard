-- AlterTable
ALTER TABLE "preis" ADD COLUMN     "minuten" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "kalkulation" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "fixkostenCent" INTEGER NOT NULL,
    "privatCent" INTEGER NOT NULL,
    "stundenProJahr" INTEGER NOT NULL,
    "aufschlagProzent" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kalkulation_pkey" PRIMARY KEY ("id")
);


-- Startwerte aus Finanzplanung_3_Jahre_Gravaix.xlsx (Rentabilitätsplan, Jahr 1):
-- Aufwendungen 45.766 € + betriebliche Steuern 1.618 € = 47.384 €; private Ausgaben 40.800 €.
-- Produktive Stunden stehen nicht im Plan: Annahme 1.250 Std./Jahr: 9 Std. × 5 Tage × 46 Wochen ≈ 2.070 Std., davon ca. 60 % direkt an Aufträgen.
INSERT INTO "kalkulation" ("id", "fixkostenCent", "privatCent", "stundenProJahr", "aufschlagProzent", "updatedAt")
VALUES (1, 4738400, 4080000, 1250, 0, CURRENT_TIMESTAMP);

-- Zeitbedarf der Beispielposten (Minuten), damit der Rechner den Mindestpreis zeigen kann
UPDATE "preis" SET "minuten" = 1.5 WHERE "name" = 'Lasergravur Text (bis 2 Zeilen)';
UPDATE "preis" SET "minuten" = 2.5 WHERE "name" = 'Lasergravur Logo einseitig';
UPDATE "preis" SET "minuten" = 1.5 WHERE "name" = 'Aufpreis zweite Seite';
UPDATE "preis" SET "minuten" = 1 WHERE "name" = 'Personalisierung je Stück (Name)';
UPDATE "preis" SET "minuten" = 6 WHERE "name" = 'Fotogravur';
UPDATE "preis" SET "minuten" = 20 WHERE "name" = 'Einrichtung und Logo-Aufbereitung';
UPDATE "preis" SET "minuten" = 35 WHERE "name" = 'Vektorisierung aufwendig';
UPDATE "preis" SET "minuten" = 10 WHERE "name" = 'Musterstück';
UPDATE "preis" SET "minuten" = 1 WHERE "name" = 'Geschenkverpackung';
UPDATE "preis" SET "minuten" = 5 WHERE "name" = 'Versand DHL Paket';
