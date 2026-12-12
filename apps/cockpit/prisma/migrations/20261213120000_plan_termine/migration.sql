-- Feste Termine aus dem Geschäftsplan
CREATE TYPE "PlanTerminArt" AS ENUM ('ZAHLUNG', 'MEILENSTEIN', 'ERINNERUNG');

CREATE TABLE "plan_termin" (
    "id" SERIAL NOT NULL,
    "datum" DATE NOT NULL,
    "titel" TEXT NOT NULL,
    "art" "PlanTerminArt" NOT NULL DEFAULT 'ERINNERUNG',
    "betragCent" INTEGER,
    "notiz" TEXT,
    "erledigt" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plan_termin_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "plan_termin_datum_idx" ON "plan_termin"("datum");

-- Startwerte aus dem Geschäftsplan (KfW, Kapitel 9 und 10). Daten sind Planwerte – im Cockpit anpassbar,
-- sobald Kreditzusage und Verträge feststehen.
INSERT INTO "plan_termin" ("datum", "titel", "art", "betragCent", "notiz", "updatedAt") VALUES
  ('2027-01-01', 'Kaufpreis Lasergrafics (Maschinen, EDV, Warenbestand)', 'ZAHLUNG', 2500000, 'Fällig bei Abschluss des Kaufvertrags. Datum anpassen, sobald der Vertrag unterschrieben ist.', CURRENT_TIMESTAMP),
  ('2027-01-01', 'Start Vollerwerb und Regelbesteuerung', 'MEILENSTEIN', NULL, 'Ab jetzt 19 % MwSt. auf Rechnungen, Umsatzsteuer-Voranmeldungen mit dem Steuerberater abstimmen.', CURRENT_TIMESTAMP),
  ('2027-03-31', 'Meilenstein Q1: Laser in Betrieb, Beratungen laufen, Online-Shop im Aufbau', 'MEILENSTEIN', NULL, NULL, CURRENT_TIMESTAMP),
  ('2027-06-30', '1. Beratungsrate Lasergrafics', 'ZAHLUNG', 750000, 'Nach 6 Monaten Beratung.', CURRENT_TIMESTAMP),
  ('2027-06-30', 'Zwischenauswertung: Umsatz, Auftragslage, Liquidität', 'MEILENSTEIN', NULL, 'Laut Plan nach sechs Monaten. Mit Steuerberater abgleichen. Meilenstein Q2: erste Industrie- und Serienkunden.', CURRENT_TIMESTAMP),
  ('2027-12-31', '2. Beratungsrate Lasergrafics', 'ZAHLUNG', 750000, 'Nach 12 Monaten Beratung.', CURRENT_TIMESTAMP),
  ('2027-12-31', 'Planumsatz Jahr 1: 100.000 €', 'MEILENSTEIN', NULL, NULL, CURRENT_TIMESTAMP),
  ('2028-06-30', 'Prüfen: Unterstützung (Minijob) für Verpackung und Versand', 'ERINNERUNG', NULL, 'Laut Plan ab Mitte des zweiten Geschäftsjahres, wenn Umsatz und Auftragslage passen.', CURRENT_TIMESTAMP),
  ('2028-12-31', 'Planumsatz Jahr 2: 150.000 €', 'MEILENSTEIN', NULL, NULL, CURRENT_TIMESTAMP),
  ('2029-01-01', 'Beginn Tilgung StartGeld (ca. 844 € pro Monat)', 'ZAHLUNG', 84400, 'Nach zwei tilgungsfreien Jahren. Genaues Datum und Betrag laut Kreditvertrag der Hausbank eintragen.', CURRENT_TIMESTAMP);
