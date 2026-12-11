-- AlterTable
ALTER TABLE "User" ADD COLUMN     "senaDevolucionHoras" INTEGER DEFAULT 24,
ADD COLUMN     "senaHabilitada" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "senaPorcentaje" INTEGER NOT NULL DEFAULT 50,
ADD COLUMN     "senaSoloParticulares" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "titularCobro" TEXT;

-- AlterTable
ALTER TABLE "Turno" ADD COLUMN     "senaComprobanteTipo" TEXT,
ADD COLUMN     "senaDevolucionHoras" INTEGER,
ADD COLUMN     "senaDevueltaAt" TIMESTAMP(3),
ADD COLUMN     "senaMonto" INTEGER,
ADD COLUMN     "senaVerificadaAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "TurnoComprobante" (
    "id" TEXT NOT NULL,
    "turnoId" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "tamano" INTEGER NOT NULL,
    "datos" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TurnoComprobante_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TurnoComprobante_turnoId_key" ON "TurnoComprobante"("turnoId");

-- AddForeignKey
ALTER TABLE "TurnoComprobante" ADD CONSTRAINT "TurnoComprobante_turnoId_fkey" FOREIGN KEY ("turnoId") REFERENCES "Turno"("id") ON DELETE CASCADE ON UPDATE CASCADE;

