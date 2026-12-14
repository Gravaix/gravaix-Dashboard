-- CreateTable
CREATE TABLE "push_abo" (
    "id" SERIAL NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "geraet" TEXT NOT NULL,
    "arten" TEXT[] DEFAULT ARRAY['pakete', 'anfragen', 'deadlines', 'freigaben']::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_abo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "push_hinweis" (
    "id" SERIAL NOT NULL,
    "schluessel" TEXT NOT NULL,
    "titel" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "geraete" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_hinweis_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "push_abo_endpoint_key" ON "push_abo"("endpoint");

-- CreateIndex
CREATE UNIQUE INDEX "push_hinweis_schluessel_key" ON "push_hinweis"("schluessel");

-- CreateIndex
CREATE INDEX "push_hinweis_createdAt_idx" ON "push_hinweis"("createdAt");

