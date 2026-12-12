-- Kennzahlen: Status „Abgesagt“, Quelle und Materialkosten je Auftrag, Marketing-Ausgaben je Monat
ALTER TYPE "AuftragStatus" ADD VALUE 'ABGESAGT';

CREATE TYPE "AuftragQuelle" AS ENUM ('EIGEN', 'LASERGRAFICS');

ALTER TABLE "auftrag" ADD COLUMN "quelle" "AuftragQuelle" NOT NULL DEFAULT 'EIGEN',
ADD COLUMN "materialCent" INTEGER;

ALTER TABLE "umsatz_monat" ADD COLUMN "marketingCent" INTEGER NOT NULL DEFAULT 0;
