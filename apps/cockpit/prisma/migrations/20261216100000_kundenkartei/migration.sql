-- AlterTable
ALTER TABLE "auftrag" ADD COLUMN     "kundeId" INTEGER;

-- CreateTable
CREATE TABLE "kunde" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "ansprechpartner" TEXT,
    "email" TEXT,
    "telefon" TEXT,
    "anschrift" TEXT,
    "notizen" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kunde_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "kunde_name_idx" ON "kunde"("name");

-- CreateIndex
CREATE INDEX "auftrag_kundeId_idx" ON "auftrag"("kundeId");

-- AddForeignKey
ALTER TABLE "auftrag" ADD CONSTRAINT "auftrag_kundeId_fkey" FOREIGN KEY ("kundeId") REFERENCES "kunde"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Bestehende Aufträge übernehmen: ein Kunde je Name (Groß-/Kleinschreibung und Leerzeichen egal),
-- Name und E-Mail aus dem jüngsten Auftrag.
INSERT INTO "kunde" ("name", "email", "createdAt", "updatedAt")
SELECT DISTINCT ON (lower(trim("kunde"))) trim("kunde"),
       (SELECT a2."kundeEmail" FROM "auftrag" a2
         WHERE lower(trim(a2."kunde")) = lower(trim(a."kunde")) AND a2."kundeEmail" IS NOT NULL
         ORDER BY a2."createdAt" DESC LIMIT 1),
       a."createdAt", CURRENT_TIMESTAMP
FROM "auftrag" a
WHERE trim("kunde") <> ''
ORDER BY lower(trim("kunde")), a."createdAt" DESC;

UPDATE "auftrag" a SET "kundeId" = k."id"
FROM "kunde" k
WHERE lower(trim(a."kunde")) = lower(k."name");
