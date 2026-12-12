-- Controles de gastroenterología (EII) y urología.
ALTER TABLE "PatientControl" ADD COLUMN "calprotectina" DOUBLE PRECISION;
ALTER TABLE "PatientControl" ADD COLUMN "pcr" DOUBLE PRECISION;
ALTER TABLE "PatientControl" ADD COLUMN "ipss" DOUBLE PRECISION;
