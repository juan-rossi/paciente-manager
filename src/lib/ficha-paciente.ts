import type { ComponentProps } from "react";
import { prisma } from "@/lib/prisma";
import type { getCurrentUser } from "@/lib/session";
import { getTenantId } from "@/lib/tenant";
import { esActivo, isPremium } from "@/lib/plan";
import { getResumenAutomatico } from "@/lib/resumen-automatico";
import type { PatientSummary } from "@/components/patient-summary";
import { patientFromApi } from "@/components/patient-form/utils";
import { tenantEspecialidad } from "@/lib/especialidad-server";
import { grupoEspecialidad, usaFotosClinicas } from "@/lib/especialidad";
import { computeTurnoDiffs, type TurnoDiff } from "@/lib/patient-turno-diff";
import { tenantEsOdontologo } from "@/lib/odontograma-server";
import { aplicarPracticas, parseDatos } from "@/lib/odontograma";
import { practicaVisitaFromDb } from "@/lib/practica-odontologica";
import type { OdontogramaResumenProps } from "@/components/odontograma/odontograma-resumen";
import type { PresupuestosProps } from "@/components/odontograma/presupuestos";
import { presupuestoFromDb } from "@/lib/presupuesto";
import {
  fotoFromDb,
  SELECT_FOTO_SIN_DATOS,
  WHERE_FOTO_VISIBLE,
} from "@/lib/foto-clinica";
import {
  estudioFromDb,
  SELECT_ESTUDIO_SIN_DATOS,
  WHERE_ESTUDIO_VISIBLE,
} from "@/lib/estudio-clinico";
import { lugarParaTeleconsultaAhora } from "@/lib/teleconsulta-ahora";

type Usuario = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

// Todo lo que necesita <PatientSummary> (la ficha del paciente y la sala de
// la teleconsulta). null = no existe o no es de este médico. Solo para el
// médico: la HC nunca la ve el asistente.
export async function propsFichaPaciente(
  user: Usuario,
  id: string,
  { turnoId }: { turnoId?: string } = {},
): Promise<ComponentProps<typeof PatientSummary> | null> {
  const tenantId = getTenantId(user);

  // Ronda 1: el paciente (que también confirma que es de este médico) junto
  // con todo lo que solo depende del médico.
  const [patient, turnoDiff, especialidad, resumenAutomatico, esOdontologo, lugarTeleconsulta] =
    await Promise.all([
      prisma.patient.findFirst({
        where: { id, doctorId: tenantId, deletedAt: null },
        include: {
          antecedentes: true,
          evoluciones: { where: { deletedAt: null }, orderBy: { fecha: "asc" } },
          controles: { where: { deletedAt: null }, orderBy: { fecha: "asc" } },
          // Sin filtro de deletedAt a propósito: el manager de consentimientos
          // muestra también los eliminados (en una sección aparte) para poder
          // restaurarlos, igual que la pestaña de evolución en el formulario.
          consentimientos: { orderBy: { fecha: "desc" } },
        },
      }),
      turnoId
        ? prisma.turno.findFirst({
            where: { id: turnoId, doctorId: tenantId },
            select: {
              nombreYApellido: true,
              dni: true,
              telefono: true,
              obraSocial: true,
            },
          })
        : null,
      tenantEspecialidad(tenantId),
      getResumenAutomatico(user),
      tenantEsOdontologo(tenantId),
      lugarParaTeleconsultaAhora(tenantId),
    ]);

  if (!patient) return null;

  const grupo = grupoEspecialidad(especialidad);
  const { values: patientValues } = patientFromApi(patient, grupo);
  const diffs: TurnoDiff[] = turnoDiff ? computeTurnoDiffs(patient, turnoDiff) : [];
  const teleconsultaAhora = lugarTeleconsulta !== null;

  // Ronda 2 (ya confirmado que el paciente es de este médico): para el
  // historial de auditoría hace falta buscar TODAS las evoluciones y
  // consentimientos que alguna vez tuvo este paciente (incluidos los
  // eliminados), no solo los activos -- si no, un registro borrado
  // desaparecería también de su propio historial de auditoría. Van junto con
  // las fotos y estudios que muestra la ficha.
  const soloIds = { select: { id: true } } as const;
  const [
    evoluciones,
    controles,
    fotosTodas,
    estudiosTodos,
    consentimientosTodos,
    odontogramas,
    presupuestosTodos,
    practicas,
    fotosVisibles,
    estudiosVisibles,
    visitasOdontograma,
    presupuestosOdontologicos,
    arancelesOdontologicos,
  ] = await Promise.all([
    prisma.patientEvolucion.findMany({ where: { patientId: id }, ...soloIds }),
    prisma.patientControl.findMany({ where: { patientId: id }, ...soloIds }),
    prisma.patientFoto.findMany({ where: { patientId: id }, ...soloIds }),
    prisma.patientEstudio.findMany({ where: { patientId: id }, ...soloIds }),
    prisma.consentimientoInformado.findMany({ where: { patientId: id }, ...soloIds }),
    prisma.patientOdontograma.findMany({ where: { patientId: id }, ...soloIds }),
    prisma.presupuestoOdontologico.findMany({ where: { patientId: id }, ...soloIds }),
    prisma.odontogramaPractica.findMany({ where: { odontograma: { patientId: id } }, ...soloIds }),
    // Dermatología y cirugía plástica: fotos clínicas (sin los bytes; las imágenes se piden aparte).
    usaFotosClinicas(grupo)
      ? prisma.patientFoto.findMany({
          where: { patientId: id, ...WHERE_FOTO_VISIBLE },
          orderBy: [{ fecha: "asc" }, { createdAt: "asc" }],
          select: SELECT_FOTO_SIN_DATOS,
        })
      : null,
    // Estudios adjuntos, de cualquier especialidad (sin los bytes).
    prisma.patientEstudio.findMany({
      where: { patientId: id, ...WHERE_ESTUDIO_VISIBLE },
      orderBy: [{ fecha: "asc" }, { createdAt: "asc" }],
      select: SELECT_ESTUDIO_SIN_DATOS,
    }),
    // Odontólogos: visitas del odontograma, presupuestos y aranceles.
    esOdontologo
      ? prisma.patientOdontograma.findMany({
          where: { patientId: id, deletedAt: null },
          orderBy: [{ fecha: "asc" }, { createdAt: "asc" }],
          include: {
            practicas: {
              where: { deletedAt: null },
              orderBy: { createdAt: "asc" },
            },
          },
        })
      : null,
    esOdontologo
      ? prisma.presupuestoOdontologico.findMany({
          where: { patientId: id, deletedAt: null },
          orderBy: [{ fecha: "desc" }, { createdAt: "desc" }],
          include: { items: true },
        })
      : null,
    esOdontologo
      ? prisma.doctorArancelPractica.findMany({
          where: { doctorId: tenantId },
          select: { practicaId: true, monto: true },
        })
      : null,
  ]);
  const fotos = fotosVisibles ? fotosVisibles.map(fotoFromDb) : null;
  const estudios = estudiosVisibles.map(estudioFromDb);

  const ids = (filas: { id: string }[]) => filas.map((f) => f.id);
  const porEntidad = [
    ["EVOLUCION", ids(evoluciones)],
    ["CONTROL", ids(controles)],
    ["FOTO", ids(fotosTodas)],
    ["ESTUDIO", ids(estudiosTodos)],
    ["CONSENTIMIENTO", ids(consentimientosTodos)],
    ["ODONTOGRAMA", ids(odontogramas)],
    ["PRACTICA_ODONTOLOGICA", ids(practicas)],
    ["PRESUPUESTO", ids(presupuestosTodos)],
  ] as const;

  const auditEntries = await prisma.auditLog.findMany({
    where: {
      doctorId: tenantId,
      OR: [
        { entidad: "PACIENTE", entidadId: id },
        ...porEntidad
          .filter(([, entidadIds]) => entidadIds.length > 0)
          .map(([entidad, entidadIds]) => ({ entidad, entidadId: { in: entidadIds } })),
      ],
    },
    include: { actor: { select: { nombre: true, apellido: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  // Odontólogos: la ficha muestra la última visita del odontograma. Mismo
  // orden que la pestaña de edición (el inicial primero, después por fecha).
  let odontograma: OdontogramaResumenProps | null = null;
  let presupuestos: PresupuestosProps | null = null;
  if (visitasOdontograma && presupuestosOdontologicos && arancelesOdontologicos) {
    const visitas = [...visitasOdontograma].sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === "INICIAL" ? -1 : 1));
    const ultima = visitas.at(-1);
    const anterior = visitas.at(-2);
    odontograma = {
      patientId: id,
      totalVisitas: visitas.length,
      historial: visitas
        .map((v) => ({
          id: v.id,
          tipo: v.tipo,
          fecha: v.fecha.toISOString().slice(0, 10),
          nota: v.nota ?? "",
          datos: parseDatos(v.datos),
          practicas: v.practicas.map(practicaVisitaFromDb),
        }))
        .reverse(),
      ultima: ultima
        ? {
            tipo: ultima.tipo,
            fecha: ultima.fecha.toISOString().slice(0, 10),
            nota: ultima.nota ?? "",
            datos: parseDatos(ultima.datos),
            practicas: ultima.practicas.map(practicaVisitaFromDb),
          }
        : null,
      anterior: anterior
        ? {
            datos: aplicarPracticas(
              parseDatos(anterior.datos),
              anterior.practicas.map(practicaVisitaFromDb),
            ),
          }
        : null,
    };

    // Presupuestos: el plan de tratamiento sale de la última visita, con sus
    // prácticas ya aplicadas (lo realizado deja de estar pendiente).
    const filas = presupuestosOdontologicos;
    const aranceles = arancelesOdontologicos;
    presupuestos = {
      patientId: id,
      initialPresupuestos: filas.map(presupuestoFromDb),
      aranceles: Object.fromEntries(
        aranceles.map((a) => [a.practicaId, a.monto]),
      ),
      datos: ultima
        ? aplicarPracticas(
            parseDatos(ultima.datos),
            ultima.practicas.map(practicaVisitaFromDb),
          )
        : null,
    };
  }

  return {
    patient,
    diffs,
    patientValues,
    auditEntries,
    transcripcionHabilitada: isPremium(user) && esActivo(user),
    resumirEvolucionesAlTerminar: resumenAutomatico.evoluciones,
    evolucionHabilitada: !esOdontologo,
    odontograma,
    presupuestos,
    fotos,
    estudios,
    grupo,
    especialidad,
    teleconsultaAhora,
  };
}
