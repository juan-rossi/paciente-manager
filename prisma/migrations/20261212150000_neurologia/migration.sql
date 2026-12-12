-- AlterEnum: antecedentes de la historia clínica de neurología
ALTER TYPE "TipoAntecedente" ADD VALUE 'ACV_AIT';
ALTER TYPE "TipoAntecedente" ADD VALUE 'CEFALEA_CRONICA';
ALTER TYPE "TipoAntecedente" ADD VALUE 'ENFERMEDAD_DESMIELINIZANTE';
ALTER TYPE "TipoAntecedente" ADD VALUE 'PARKINSONISMO';
ALTER TYPE "TipoAntecedente" ADD VALUE 'NEUROPATIA_PERIFERICA';

-- AlterTable: examen neurológico
ALTER TABLE "Patient" ADD COLUMN "neuConciencia" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuCognitivo" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuLenguaje" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuParesCraneales" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuFuerzaDer" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuFuerzaIzq" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuTonoDer" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuTonoIzq" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuReflejosDer" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuReflejosIzq" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuPlantarDer" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuPlantarIzq" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuSensibilidadDer" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuSensibilidadIzq" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuMovimientos" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuCoordinacion" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuMarcha" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuMeningeos" TEXT;
ALTER TABLE "Patient" ADD COLUMN "neuEscalas" TEXT;

-- AlterTable: controles de neurología (MoCA, crisis, días de cefalea, EDSS)
ALTER TABLE "PatientControl" ADD COLUMN "moca" DOUBLE PRECISION;
ALTER TABLE "PatientControl" ADD COLUMN "crisisMes" DOUBLE PRECISION;
ALTER TABLE "PatientControl" ADD COLUMN "diasCefaleaMes" DOUBLE PRECISION;
ALTER TABLE "PatientControl" ADD COLUMN "edss" DOUBLE PRECISION;
