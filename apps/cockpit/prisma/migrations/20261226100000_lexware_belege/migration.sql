-- Belege direkt an Lexware Office senden
ALTER TABLE "beleg" ADD COLUMN "lexwareId" TEXT,
ADD COLUMN "lexwareAm" TIMESTAMP(3),
ADD COLUMN "lexwareFehler" TEXT;

CREATE TABLE "lexware_einstellung" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "autoSeit" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lexware_einstellung_pkey" PRIMARY KEY ("id")
);
