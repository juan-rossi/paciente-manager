import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { propsHistoriaClinica } from "@/lib/historia-clinica-form";
import { BreadcrumbTitle } from "@/components/breadcrumb";
import { PatientForm } from "@/components/patient-form/patient-form";
import { PageEnter } from "@/components/page-transition";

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

  const hc = await propsHistoriaClinica(user, id);
  if (!hc) notFound();

  return (
    <PageEnter>
      <div className="flex flex-col gap-4">
        <BreadcrumbTitle
          items={[
            { label: "Pacientes", href: "/dashboard" },
            { label: hc.patient.nombreYApellido, href: `/patients/${hc.patient.id}` },
          ]}
          title="Editar"
        />
        <PatientForm {...hc.form} initialTab={tab} />
      </div>
    </PageEnter>
  );
}
