import type { ComponentProps } from "react";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { getTenantId } from "@/lib/tenant";
import { esActivo, isPremium } from "@/lib/plan";
import { getResumenAutomatico } from "@/lib/resumen-automatico";
import {
  emptyPatientFormValues,
  odontogramaFromApi,
  patientFromApi,
  tieneExamenFisicoCargado,
} from "@/components/patient-form/utils";
import type { PatientForm } from "@/components/patient-form/patient-form";
import { tenantEsOdontologo } from "@/lib/odontograma-server";
import { tenantEspecialidad } from "@/lib/especialidad-server";
import { grupoEspecialidad, usaExamenFisico, usaFotosClinicas } from "@/lib/especialidad";
import { fotoFromDb, SELECT_FOTO_SIN_DATOS, WHERE_FOTO_VISIBLE } from "@/lib/foto-clinica";
import { estudioFromDb, SELECT_ESTUDIO_SIN_DATOS, WHERE_ESTUDIO_VISIBLE } from "@/lib/estudio-clinico";
import { usaChequeoPreventivo } from "@/lib/chequeo-preventivo";
import { alertasClinicas } from "@/components/patient-form/constants";

type Usuario = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;
type PropsForm = ComponentProps<typeof PatientForm>;

// Todo lo que necesita <PatientForm mode="edit"> para la HC de un paciente
// (Editar paciente y la sala de la teleconsulta). null = no existe o no es
// de este médico. Solo para el médico: la HC nunca la ve el asistente.
export async function propsHistoriaClinica(user: Usuario, patientId: string) {
  const patient = await prisma.patient.findFirst({
    where: { id: patientId, doctorId: getTenantId(user), deletedAt: null },
    include: {
      antecedentes: true,
      // Sin filtro de deletedAt acá a propósito: la pestaña de evolución
      // muestra también las eliminadas (atenuadas) para poder restaurarlas.
      evoluciones: { orderBy: { fecha: "asc" } },
    },
  });
  if (!patient) return null;

  const especialidad = await tenantEspecialidad(patient.doctorId);
  const grupo = grupoEspecialidad(especialidad);
  const { values, evoluciones, evolucionesEliminadas } = patientFromApi(patient, grupo);
  const resumenAutomatico = await getResumenAutomatico(user);
  const odontogramaHabilitado = await tenantEsOdontologo(patient.doctorId);
  // Las especialidades con examen propio no usan el físico, salvo que este
  // paciente ya tenga algo cargado ahí (ver tieneExamenFisicoCargado()).
  const examenFisicoHabilitado = usaExamenFisico(especialidad) || tieneExamenFisicoCargado(patient, grupo);
  const odontogramas = odontogramaHabilitado
    ? await prisma.patientOdontograma.findMany({
        where: { patientId: patient.id, deletedAt: null },
        orderBy: [{ fecha: "asc" }, { createdAt: "asc" }],
        include: {
          practicas: { where: { deletedAt: null }, orderBy: { createdAt: "asc" } },
        },
      })
    : [];

  // Dermatología y cirugía plástica: fotos clínicas de las evoluciones (sin los bytes).
  const fotos = usaFotosClinicas(grupo)
    ? (
        await prisma.patientFoto.findMany({
          where: { patientId: patient.id, ...WHERE_FOTO_VISIBLE },
          orderBy: [{ fecha: "asc" }, { createdAt: "asc" }],
          select: SELECT_FOTO_SIN_DATOS,
        })
      ).map(fotoFromDb)
    : null;

  // Estudios adjuntos a las evoluciones (sin los bytes).
  const estudios = (
    await prisma.patientEstudio.findMany({
      where: { patientId: patient.id, ...WHERE_ESTUDIO_VISIBLE },
      orderBy: [{ fecha: "asc" }, { createdAt: "asc" }],
      select: SELECT_ESTUDIO_SIN_DATOS,
    })
  ).map(estudioFromDb);

  const form = {
    mode: "edit",
    patientId: patient.id,
    initialValues: values,
    initialEvoluciones: evoluciones,
    initialEvolucionesEliminadas: evolucionesEliminadas,
    transcripcionHabilitada: isPremium(user) && esActivo(user),
    resumenAutomatico,
    odontogramaHabilitado,
    examenFisicoHabilitado,
    grupo,
    chequeoPreventivo: usaChequeoPreventivo(especialidad),
    fotos,
    estudios,
    initialOdontogramas: odontogramas.map(odontogramaFromApi),
  } satisfies PropsForm;

  return {
    patient: { id: patient.id, nombreYApellido: patient.nombreYApellido },
    alertas: alertasClinicas(grupo, patient.antecedentes),
    form,
  };
}

// <PatientForm mode="create"> para un paciente nuevo (la sala de la
// teleconsulta), con los datos que ya se tengan precargados.
export async function propsHistoriaClinicaNueva(
  user: Usuario,
  precarga: { nombreYApellido?: string; nroDocumento?: string; telefono?: string; obraSocial?: string }
) {
  const especialidad = await tenantEspecialidad(getTenantId(user));
  const grupo = grupoEspecialidad(especialidad);
  const initialValues = emptyPatientFormValues(grupo);
  initialValues.nombreYApellido = precarga.nombreYApellido ?? "";
  initialValues.nroDocumento = precarga.nroDocumento ?? "";
  initialValues.telefono = precarga.telefono ?? "";
  initialValues.obraSocial = precarga.obraSocial ?? "";
  return {
    mode: "create",
    initialValues,
    transcripcionHabilitada: isPremium(user) && esActivo(user),
    resumenAutomatico: await getResumenAutomatico(user),
    odontogramaHabilitado: await tenantEsOdontologo(getTenantId(user)),
    examenFisicoHabilitado: usaExamenFisico(especialidad),
    grupo,
    chequeoPreventivo: usaChequeoPreventivo(especialidad),
    fotos: usaFotosClinicas(grupo) ? [] : null,
  } satisfies PropsForm;
}
