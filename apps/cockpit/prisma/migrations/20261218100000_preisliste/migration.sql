-- CreateEnum
CREATE TYPE "PreisArt" AS ENUM ('ROHLING', 'GRAVUR', 'EINRICHTUNG', 'SONSTIGES');

-- CreateTable
CREATE TABLE "preis" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "art" "PreisArt" NOT NULL DEFAULT 'ROHLING',
    "preisCent" INTEGER NOT NULL,
    "einkaufCent" INTEGER,
    "einmalig" BOOLEAN NOT NULL DEFAULT false,
    "notiz" TEXT,
    "archiviert" BOOLEAN NOT NULL DEFAULT false,
    "sortierung" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "preis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "preis_staffel" (
    "id" SERIAL NOT NULL,
    "abMenge" INTEGER NOT NULL,
    "rabattProzent" INTEGER NOT NULL,

    CONSTRAINT "preis_staffel_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "preis_archiviert_art_idx" ON "preis"("archiviert", "art");

-- CreateIndex
CREATE UNIQUE INDEX "preis_staffel_abMenge_key" ON "preis_staffel"("abMenge");


-- Beispielpreise zum Start (netto, alle änderbar). „Beispiel“ in der Notiz zeigt, was noch geprüft werden muss.
INSERT INTO "preis" ("name", "art", "preisCent", "einkaufCent", "einmalig", "notiz", "sortierung", "updatedAt") VALUES
  ('Kugelschreiber Metall', 'ROHLING', 190, 80, false, 'Beispielpreis', 10, CURRENT_TIMESTAMP),
  ('Schlüsselanhänger Edelstahl', 'ROHLING', 290, 110, false, 'Beispielpreis', 20, CURRENT_TIMESTAMP),
  ('Typenschild Messing 80 × 40 mm', 'ROHLING', 550, 220, false, 'Beispielpreis', 30, CURRENT_TIMESTAMP),
  ('Frühstücksbrettchen Buche', 'ROHLING', 790, 350, false, 'Beispielpreis', 40, CURRENT_TIMESTAMP),
  ('Thermobecher Edelstahl 500 ml', 'ROHLING', 1290, 550, false, 'Beispielpreis', 50, CURRENT_TIMESTAMP),
  ('Schneidebrett Bambus groß', 'ROHLING', 1490, 600, false, 'Beispielpreis', 60, CURRENT_TIMESTAMP),
  ('Acrylpokal 20 cm', 'ROHLING', 2200, 900, false, 'Beispielpreis', 70, CURRENT_TIMESTAMP),
  ('Lasergravur Text (bis 2 Zeilen)', 'GRAVUR', 200, NULL, false, 'Beispielpreis', 10, CURRENT_TIMESTAMP),
  ('Lasergravur Logo einseitig', 'GRAVUR', 350, NULL, false, 'Beispielpreis', 20, CURRENT_TIMESTAMP),
  ('Aufpreis zweite Seite', 'GRAVUR', 250, NULL, false, 'Beispielpreis', 30, CURRENT_TIMESTAMP),
  ('Personalisierung je Stück (Name)', 'GRAVUR', 150, NULL, false, 'Beispielpreis', 40, CURRENT_TIMESTAMP),
  ('Fotogravur', 'GRAVUR', 990, NULL, false, 'Beispielpreis', 50, CURRENT_TIMESTAMP),
  ('Einrichtung und Logo-Aufbereitung', 'EINRICHTUNG', 2500, NULL, true, 'Beispielpreis', 10, CURRENT_TIMESTAMP),
  ('Vektorisierung aufwendig', 'EINRICHTUNG', 4500, NULL, true, 'Beispielpreis', 20, CURRENT_TIMESTAMP),
  ('Musterstück', 'EINRICHTUNG', 1500, NULL, true, 'Beispielpreis', 30, CURRENT_TIMESTAMP),
  ('Geschenkverpackung', 'SONSTIGES', 250, 90, false, 'Beispielpreis', 10, CURRENT_TIMESTAMP),
  ('Versand DHL Paket', 'SONSTIGES', 690, 550, true, 'Beispielpreis', 20, CURRENT_TIMESTAMP);

INSERT INTO "preis_staffel" ("abMenge", "rabattProzent") VALUES (25, 5), (50, 10), (100, 15), (250, 20);
