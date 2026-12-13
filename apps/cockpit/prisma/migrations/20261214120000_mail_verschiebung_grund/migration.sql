-- AlterTable
ALTER TABLE "mail_verschiebung" ADD COLUMN     "grund" TEXT,
ADD COLUMN     "lauf" TEXT;

-- CreateIndex
CREATE INDEX "mail_verschiebung_lauf_idx" ON "mail_verschiebung"("lauf");

