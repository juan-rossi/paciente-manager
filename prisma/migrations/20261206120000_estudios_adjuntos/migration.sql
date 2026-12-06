-- AlterEnum: auditoría de los estudios adjuntos
ALTER TYPE "AuditEntidad" ADD VALUE 'ESTUDIO';

-- CreateTable: estudios adjuntos a la historia clínica (PDF o imagen)
CREATE TABLE "PatientEstudio" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL,
    "evolucionId" TEXT,
    "titulo" TEXT NOT NULL,
    "nota" TEXT,
    "nombre" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "tamano" INTEGER NOT NULL,
    "datos" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "PatientEstudio_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PatientEstudio_patientId_fecha_idx" ON "PatientEstudio"("patientId", "fecha");

-- CreateIndex
CREATE INDEX "PatientEstudio_evolucionId_idx" ON "PatientEstudio"("evolucionId");

-- AddForeignKey
ALTER TABLE "PatientEstudio" ADD CONSTRAINT "PatientEstudio_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatientEstudio" ADD CONSTRAINT "PatientEstudio_evolucionId_fkey" FOREIGN KEY ("evolucionId") REFERENCES "PatientEvolucion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
