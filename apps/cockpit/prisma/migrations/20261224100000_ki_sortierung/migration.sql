-- KI-Sortierung: vorgeschlagener Ordner und Systemmails
ALTER TABLE "mail_analyse" ADD COLUMN "zielOrdner" TEXT,
ADD COLUMN "zielSicher" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "automatisch" BOOLEAN NOT NULL DEFAULT false;
