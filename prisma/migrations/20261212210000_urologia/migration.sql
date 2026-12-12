-- Urología: antecedentes propios, examen urológico.
ALTER TYPE "TipoAntecedente" ADD VALUE 'LITIASIS_URINARIA';
ALTER TYPE "TipoAntecedente" ADD VALUE 'INFECCIONES_URINARIAS';
ALTER TYPE "TipoAntecedente" ADD VALUE 'CIRUGIA_UROLOGICA';
ALTER TYPE "TipoAntecedente" ADD VALUE 'SONDA_VESICAL';
ALTER TABLE "Patient" ADD COLUMN "uroPunoPercusionDer" TEXT;
ALTER TABLE "Patient" ADD COLUMN "uroPunoPercusionIzq" TEXT;
ALTER TABLE "Patient" ADD COLUMN "uroAbdomen" TEXT;
ALTER TABLE "Patient" ADD COLUMN "uroTesticuloDer" TEXT;
ALTER TABLE "Patient" ADD COLUMN "uroTesticuloIzq" TEXT;
ALTER TABLE "Patient" ADD COLUMN "uroCordonDer" TEXT;
ALTER TABLE "Patient" ADD COLUMN "uroCordonIzq" TEXT;
ALTER TABLE "Patient" ADD COLUMN "uroPene" TEXT;
ALTER TABLE "Patient" ADD COLUMN "uroPerine" TEXT;
ALTER TABLE "Patient" ADD COLUMN "uroTactoRectal" TEXT;
ALTER TABLE "Patient" ADD COLUMN "uroProstata" TEXT;
ALTER TABLE "Patient" ADD COLUMN "uroOrina" TEXT;
ALTER TABLE "Patient" ADD COLUMN "uroResiduo" TEXT;
ALTER TABLE "Patient" ADD COLUMN "uroFlujometria" TEXT;
