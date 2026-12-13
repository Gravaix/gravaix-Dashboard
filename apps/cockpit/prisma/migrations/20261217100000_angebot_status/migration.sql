-- CreateEnum
CREATE TYPE "AngebotStatus" AS ENUM ('OFFEN', 'ANGENOMMEN', 'ABGELEHNT');

-- AlterTable
ALTER TABLE "angebot" ADD COLUMN     "gesendetAm" TIMESTAMP(3),
ADD COLUMN     "nachgefasst" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "nachgefasstAm" TIMESTAMP(3),
ADD COLUMN     "status" "AngebotStatus" NOT NULL DEFAULT 'OFFEN';

-- CreateIndex
CREATE INDEX "angebot_status_idx" ON "angebot"("status");

