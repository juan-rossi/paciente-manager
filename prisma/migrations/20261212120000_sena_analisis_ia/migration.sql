-- AlterEnum
ALTER TYPE "UsoIATipo" ADD VALUE 'COMPROBANTE';

-- AlterTable
ALTER TABLE "Turno" ADD COLUMN     "senaAnalisisIA" JSONB,
ADD COLUMN     "senaNumeroOperacion" TEXT;

-- CreateIndex
CREATE INDEX "Turno_doctorId_senaNumeroOperacion_idx" ON "Turno"("doctorId", "senaNumeroOperacion");

