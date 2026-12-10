-- AlterEnum: antecedentes de la historia clínica de neumonología
ALTER TYPE "TipoAntecedente" ADD VALUE 'BRONQUIECTASIAS';
ALTER TYPE "TipoAntecedente" ADD VALUE 'ENFERMEDAD_INTERSTICIAL';
ALTER TYPE "TipoAntecedente" ADD VALUE 'TUBERCULOSIS';
ALTER TYPE "TipoAntecedente" ADD VALUE 'NEUMONIAS_RECURRENTES';
ALTER TYPE "TipoAntecedente" ADD VALUE 'TROMBOEMBOLISMO_PULMONAR';
ALTER TYPE "TipoAntecedente" ADD VALUE 'EXPOSICION_LABORAL_RESPIRATORIA';
ALTER TYPE "TipoAntecedente" ADD VALUE 'OXIGENOTERAPIA_DOMICILIARIA';
ALTER TYPE "TipoAntecedente" ADD VALUE 'VENTILACION_NO_INVASIVA';

-- AlterTable: detalle del tabaquismo (neumonología)
ALTER TABLE "Patient" ADD COLUMN "tabaquismo" TEXT;
ALTER TABLE "Patient" ADD COLUMN "tabacoCigarrillosDia" TEXT;
ALTER TABLE "Patient" ADD COLUMN "tabacoAnios" TEXT;
ALTER TABLE "Patient" ADD COLUMN "tabacoAnioCese" TEXT;
ALTER TABLE "Patient" ADD COLUMN "tabacoVapeo" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable: controles de neumonología (espirometría y escalas)
ALTER TABLE "PatientControl" ADD COLUMN "cvf" DOUBLE PRECISION;
ALTER TABLE "PatientControl" ADD COLUMN "vef1Cvf" DOUBLE PRECISION;
ALTER TABLE "PatientControl" ADD COLUMN "mmrc" DOUBLE PRECISION;
ALTER TABLE "PatientControl" ADD COLUMN "cat" DOUBLE PRECISION;
ALTER TABLE "PatientControl" ADD COLUMN "act" DOUBLE PRECISION;
