-- Verlauf je Paket (Stand + Satz pro Mail), Absender/Empfänger
ALTER TABLE "sendung" ADD COLUMN "absender" TEXT,
ADD COLUMN "absenderAdresse" TEXT,
ADD COLUMN "empfaenger" TEXT,
ADD COLUMN "empfaengerAdresse" TEXT;

ALTER TABLE "sendung_mail" ADD COLUMN "satz" TEXT,
ADD COLUMN "stand" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN "status" "SendungStatus";

-- Schon gelesene Mails einmal neu einlesen, damit der Verlauf auch für bestehende Pakete entsteht
UPDATE "sendung_mail" SET "stand" = 1;
