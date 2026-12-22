import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { PatientSummary } from "@/components/patient-summary";
import { PageEnter } from "@/components/page-transition";
import { propsFichaPaciente } from "@/lib/ficha-paciente";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ turnoId?: string; tab?: string }>;
};

export default async function PatientDetailPage({
  params,
  searchParams,
}: Props) {
  const user = await getCurrentUser();
  // La historia clínica es solo del médico: un asistente nunca la ve (el
  // proxy ya la saca de /patients, esto es la segunda barrera).
  if (!user || user.role !== "DOCTOR") notFound();

  const { id } = await params;
  const { turnoId, tab } = await searchParams;

  const ficha = await propsFichaPaciente(user, id, { turnoId });
  if (!ficha) notFound();

  // Alimenta "últimos pacientes vistos" de la búsqueda. Si falla no debe
  // romper la ficha: es solo una comodidad de navegación.
  await prisma.pacienteVisto
    .upsert({
      where: { userId_patientId: { userId: user.id, patientId: id } },
      create: { userId: user.id, patientId: id },
      update: { vistoAt: new Date() },
    })
    .catch((error) =>
      console.error("No se pudo registrar el paciente visto", error),
    );

  return (
    <PageEnter>
      <PatientSummary {...ficha} tabInicial={tab} />
    </PageEnter>
  );
}
