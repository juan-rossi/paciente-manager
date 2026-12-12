-- Chequeo preventivo del adulto (clínica médica, medicina familiar, geriatría).
ALTER TABLE "Patient" ADD COLUMN "chequeoPreventivo" JSONB NOT NULL DEFAULT '{}';
