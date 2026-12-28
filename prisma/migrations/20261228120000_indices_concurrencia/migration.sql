-- La ficha del paciente y la HC filtran evoluciones por paciente: sin índice,
-- cada apertura recorría la tabla entera (todas las evoluciones de todos los
-- médicos).
CREATE INDEX IF NOT EXISTS "PatientEvolucion_patientId_fecha_idx" ON "PatientEvolucion"("patientId", "fecha");

-- Agenda: turnos de un médico en un rango de fechas. Reemplaza al índice solo
-- por "doctorId", que queda cubierto por el prefijo del compuesto (se crea
-- primero el nuevo para no quedar nunca sin índice por médico).
-- IF NOT EXISTS: la migración 20261125120000_reporte_ingresos de la rama
-- `reportes` (sin mergear) crea el mismo índice; así esta no falla si esa se
-- aplica antes.
CREATE INDEX IF NOT EXISTS "Turno_doctorId_inicio_idx" ON "Turno"("doctorId", "inicio");
DROP INDEX IF EXISTS "Turno_doctorId_idx";
