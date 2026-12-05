-- AlterEnum: kinesiología
ALTER TYPE "Especialidad" ADD VALUE 'KINESIOLOGIA';

-- AlterEnum: antecedentes de kinesiología
ALTER TYPE "TipoAntecedente" ADD VALUE 'MARCAPASOS_IMPLANTES';
ALTER TYPE "TipoAntecedente" ADD VALUE 'TRATAMIENTO_KINESICO_PREVIO';

-- AlterTable: evaluación kinésica y derivación
ALTER TABLE "Patient" ADD COLUMN "kinPostura" TEXT,
ADD COLUMN "kinEquilibrio" TEXT,
ADD COLUMN "kinRespiratorio" TEXT,
ADD COLUMN "kinDiagnosticoMedico" TEXT,
ADD COLUMN "kinSesionesIndicadas" TEXT;
