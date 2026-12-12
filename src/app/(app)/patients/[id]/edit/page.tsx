import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { getTenantId } from "@/lib/tenant";
import { esActivo, isPremium } from "@/lib/plan";
import { getResumenAutomatico } from "@/lib/resumen-automatico";
import { BreadcrumbTitle } from "@/components/breadcrumb";
import { PatientForm } from "@/components/patient-form/patient-form";
import { patientFromApi, tieneExamenFisicoCargado } from "@/components/patient-form/utils";
import { PageEnter } from "@/components/page-transition";
import { odontogramaFromApi } from "@/components/patient-form/utils";
import { tenantEsOdontologo } from "@/lib/odontograma-server";
import { tenantEspecialidad } from "@/lib/especialidad-server";
import { grupoEspecialidad, usaExamenFisico, usaFotosClinicas } from "@/lib/especialidad";
import { fotoFromDb, SELECT_FOTO_SIN_DATOS, WHERE_FOTO_VISIBLE } from "@/lib/foto-clinica";
import { estudioFromDb, SELECT_ESTUDIO_SIN_DATOS, WHERE_ESTUDIO_VISIBLE } from "@/lib/estudio-clinico";
import { usaChequeoPreventivo } from "@/lib/chequeo-preventivo";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
};

export default async function EditPatientPage({ params, searchParams }: Props) {
  const user = await getCurrentUser();
  // La historia clínica es solo del médico: un asistente nunca la ve (el
  // proxy ya la saca de /patients, esto es la segunda barrera).
  if (!user || user.role !== "DOCTOR") notFound();

  const { id } = await params;
  const { tab } = await searchParams;

  const patient = await prisma.patient.findFirst({
    where: { id, doctorId: getTenantId(user), deletedAt: null },
    include: {
      antecedentes: true,
      // Sin filtro de deletedAt acá a propósito: la pestaña de evolución
      // muestra también las eliminadas (atenuadas) para poder restaurarlas.
      evoluciones: { orderBy: { fecha: "asc" } },
    },
  });

  if (!patient) {
    notFound();
  }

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
  const fotos =
    usaFotosClinicas(grupo)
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

  return (
    <PageEnter>
      <div className="flex flex-col gap-4">
        <BreadcrumbTitle
          items={[
            { label: "Pacientes", href: "/dashboard" },
            { label: patient.nombreYApellido, href: `/patients/${patient.id}` },
          ]}
          title="Editar"
        />
        <PatientForm
          mode="edit"
          patientId={patient.id}
          initialValues={values}
          initialEvoluciones={evoluciones}
          initialEvolucionesEliminadas={evolucionesEliminadas}
          transcripcionHabilitada={isPremium(user) && esActivo(user)}
          resumenAutomatico={resumenAutomatico}
          odontogramaHabilitado={odontogramaHabilitado}
          examenFisicoHabilitado={examenFisicoHabilitado}
          grupo={grupo}
          chequeoPreventivo={usaChequeoPreventivo(especialidad)}
          fotos={fotos}
          estudios={estudios}
          initialOdontogramas={odontogramas.map(odontogramaFromApi)}
          initialTab={tab}
        />
      </div>
    </PageEnter>
  );
}
