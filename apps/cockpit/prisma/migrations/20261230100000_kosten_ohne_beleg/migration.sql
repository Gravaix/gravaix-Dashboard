-- Kosten ohne Beleg: ab wann (und bis wann) sie anfallen, als „JJJJ-MM“
ALTER TABLE "kosten_posten" ADD COLUMN "abMonat" TEXT,
ADD COLUMN "bisMonat" TEXT;
UPDATE "kosten_posten" SET "abMonat" = to_char("updatedAt", 'YYYY-MM') WHERE "manuellCent" IS NOT NULL;
