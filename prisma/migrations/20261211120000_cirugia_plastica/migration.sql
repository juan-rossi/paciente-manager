-- AlterEnum: especialidad nueva
ALTER TYPE "Especialidad" ADD VALUE 'CIRUGIA_PLASTICA_ESTETICA_Y_REPARADORA';

-- AlterEnum: antecedentes de la historia clínica de cirugía plástica
ALTER TYPE "TipoAntecedente" ADD VALUE 'CIRUGIAS_ESTETICAS_PREVIAS';
ALTER TYPE "TipoAntecedente" ADD VALUE 'TRATAMIENTOS_ESTETICOS_PREVIOS';
ALTER TYPE "TipoAntecedente" ADD VALUE 'IMPLANTES_ESTETICOS';
ALTER TYPE "TipoAntecedente" ADD VALUE 'CICATRIZACION_QUELOIDE';
ALTER TYPE "TipoAntecedente" ADD VALUE 'HERPES_RECURRENTE';

-- AlterTable: examen estético
ALTER TABLE "Patient" ADD COLUMN "estZona" TEXT;
ALTER TABLE "Patient" ADD COLUMN "estPiel" TEXT;
ALTER TABLE "Patient" ADD COLUMN "estFacial" TEXT;
ALTER TABLE "Patient" ADD COLUMN "estCorporal" TEXT;
ALTER TABLE "Patient" ADD COLUMN "estCicatrices" TEXT;
ALTER TABLE "Patient" ADD COLUMN "estExpectativas" TEXT;
ALTER TABLE "Patient" ADD COLUMN "estPlan" TEXT;

-- AlterTable: procedimientos (producto, lote, vencimiento) de cada evolución
ALTER TABLE "PatientEvolucion" ADD COLUMN "procedimientos" JSONB;
