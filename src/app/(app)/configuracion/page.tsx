import { cookies } from "next/headers";
import {
  Building2,
  Database,
  CalendarDays,
  Eye,
  Lock,
  MessageSquare,
  Mic,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  Video,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { getEstadoModeracionPerfil } from "@/lib/moderacion";
import { reconciliarPreapprovalPendiente } from "@/lib/mp-reconciliar";
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ConfiguracionTabs } from "@/components/configuracion-tabs";
import {
  CONFIGURACION_TAB_COOKIE,
  DEFAULT_CONFIGURACION_TAB,
  esConfiguracionTab,
  type ConfiguracionTab,
} from "@/lib/configuracion-tabs";
import { MiPracticaSettings } from "@/components/mi-practica-settings";
import { SecretaryUsers } from "@/components/secretary-users";
import { MessagingSettings } from "@/components/messaging-settings";
import { DictadoSettings } from "@/components/dictado-settings";
import { esOdontologica, grupoEspecialidad } from "@/lib/especialidad";
import { ArancelesSettings } from "@/components/aranceles-settings";
import { PlanSettings } from "@/components/plan-settings";
import { PagoConfirmadoModal } from "@/components/pago-confirmado-modal";
import { ExportSettings } from "@/components/export-settings";
import { ImportacionSettings } from "@/components/importacion-settings";
import { BajaCuentaSettings } from "@/components/baja-cuenta-settings";
import { getImportacionesVista } from "@/lib/importacion-vista";
import { MiPerfilSettings } from "@/components/mi-perfil-settings";
import { CoberturasSettings } from "@/components/coberturas-settings";
import { PerfilPublicoSettings } from "@/components/perfil-publico-settings";
import { AgendaPublicaSettings } from "@/components/agenda-publica-settings";
import { redesDeUsuario } from "@/lib/redes-sociales";
import { SeguridadSettings } from "@/components/seguridad-settings";
import { diasRestantesDeTrial, esActivo, isPremium } from "@/lib/plan";
import { ensureLugarSlugs } from "@/lib/public-slug";
import { listarSecretariasDelMedico } from "@/lib/secretarias";
import { PageEnter } from "@/components/page-transition";
import { teleconsultaHabilitada } from "@/lib/feature-flags";
import { planPermiteTeleconsulta, teleconsultaEfectiva } from "@/lib/teleconsulta-config";
import { TeleconsultaSettings } from "@/components/teleconsulta-settings";

export const dynamic = "force-dynamic";

// Sidebar (no la pill horizontal default de TabsTrigger): plano, alineado a
// la izquierda, con un acento de color a la izquierda cuando está activo.
const navItemClass =
  "w-full justify-start gap-2.5 rounded-lg border-0 border-l-2 border-transparent bg-transparent px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground data-active:border-l-primary data-active:bg-primary/10 data-active:text-primary data-active:hover:bg-primary/10 data-active:hover:text-primary";

const groupLabelClass =
  "px-3 pt-3 pb-1.5 text-[10px] font-bold tracking-wide text-muted-foreground/75 uppercase first:pt-1";

type Props = { searchParams: Promise<{ tab?: string; pago?: string }> };

export default async function ConfiguracionPage({ searchParams }: Props) {
  const user = await getCurrentUser();
  if (!user) return null;

  // `?tab=` (deep link, ver /cuenta-inactiva) tiene prioridad sobre la
  // cookie -- que sigue siendo la fuente para la navegación normal entre
  // tabs (ver ConfiguracionTabCookieReset).
  const { tab: tabParam, pago: pagoParam } = await searchParams;

  // Un aviso "Confirmando tu suscripción" no debe sobrevivir a un cobro ya
  // aprobado (ver `mp-reconciliar.ts`).
  let mpPreapprovalStatus = user.mpPreapprovalStatus;
  if (user.role === "DOCTOR" && mpPreapprovalStatus === "PENDING" && user.mpPreapprovalId) {
    if (await reconciliarPreapprovalPendiente(user.id, user.mpPreapprovalId)) {
      mpPreapprovalStatus = "AUTHORIZED";
    }
  }
  // Dictado y resumen con IA son Premium: sin plan Premium vigente la sección
  // "Dictado e IA" no se muestra (ni por deep link ni por la tab guardada).
  const iaHabilitada = isPremium(user) && esActivo(user);
  // Aranceles: solo el odontólogo (prellenan sus presupuestos).
  const arancelesHabilitados = user.role === "DOCTOR" && esOdontologica(user.especialidad);
  // Teleconsulta: la sección existe solo si la plataforma la tiene prendida
  // (TELECONSULTA_HABILITADA). Es Premium: sin el plan se ve bloqueada (para
  // que se sepa que existe); con el plan, cada médico elige si la usa.
  const plataformaTeleconsulta = teleconsultaHabilitada();
  const premiumTeleconsulta = planPermiteTeleconsulta(user);
  const teleconsulta = teleconsultaEfectiva(plataformaTeleconsulta && premiumTeleconsulta, user);
  const tabsOcultas: ConfiguracionTab[] = [
    ...(iaHabilitada ? [] : (["dictado"] as const)),
    ...(plataformaTeleconsulta ? [] : (["teleconsulta"] as const)),
    ...(arancelesHabilitados ? [] : (["aranceles"] as const)),
  ];
  const esTabVisible = (tab: string | undefined): tab is ConfiguracionTab =>
    esConfiguracionTab(tab) && !tabsOcultas.includes(tab);

  const cookieStore = await cookies();
  const tabGuardada = cookieStore.get(CONFIGURACION_TAB_COOKIE)?.value;
  const initialTab = esTabVisible(tabParam)
    ? tabParam
    : esTabVisible(tabGuardada)
      ? tabGuardada
      : DEFAULT_CONFIGURACION_TAB;

  // Los lugares cargados antes del link por lugar no tienen `publicSlug` --
  // se completa acá, antes de leerlos, para que Mi perfil pueda mostrarlo.
  if (user.role === "DOCTOR") await ensureLugarSlugs(user.id);

  const [blocks, secretarias, lugares, prepagas, prepagasDelDoctor, moderacion, importaciones, foto] = await Promise.all([
    prisma.workScheduleBlock.findMany({
      where: { userId: user.id },
      orderBy: [{ diaSemana: "asc" }, { horaInicio: "asc" }],
    }),
    listarSecretariasDelMedico(user.id),
    prisma.lugarDeTrabajo.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: { createdAt: "asc" },
    }),
    prisma.prepaga.findMany({ select: { id: true, nombre: true, nombreCompleto: true }, orderBy: { nombre: "asc" } }),
    prisma.doctorPrepaga.findMany({
      where: { doctorId: user.id },
      select: { prepagaId: true, aceptaTeleconsulta: true },
    }),
    getEstadoModeracionPerfil(user.id),
    getImportacionesVista(user.id),
    // La foto no viene con `getCurrentUser()` (ver el `omit` en src/lib/prisma.ts).
    prisma.user.findUnique({ where: { id: user.id }, select: { fotoPerfilBase64: true } }),
  ]);

  const [practicasOdontologicas, aranceles] = arancelesHabilitados
    ? await Promise.all([
        prisma.practicaOdontologica.findMany({
          where: { activo: true },
          select: { id: true, codigo: true, descripcion: true, capitulo: true, subgrupo: true },
          orderBy: { codigo: "asc" },
        }),
        prisma.doctorArancelPractica.findMany({
          where: { doctorId: user.id },
          select: { practicaId: true, monto: true },
        }),
      ])
    : [[], []];

  const nombreMedico = [user.tituloCortesia, user.nombre, user.apellido].filter(Boolean).join(" ");
  const lugaresConHorarios = lugares.map((l) => ({
    ...l,
    tieneHorarios: blocks.some((b) => b.lugarId === l.id),
  }));
  const fueraDelDirectorioMotivo = user.fueraDelDirectorioAt ? (user.fueraDelDirectorioMotivo ?? "") : null;

  const initialSecretarias = secretarias.map((s) => ({ ...s, createdAt: s.createdAt.toISOString() }));

  return (
    <PageEnter>
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-semibold">Configuración</h1>

        {/* Solo el médico paga (ver /api/mercadopago/checkout). */}
        <PagoConfirmadoModal retornoDePago={pagoParam === "retorno" && user.role === "DOCTOR"} />

        <ConfiguracionTabs
          initialTab={initialTab}
          tabsOcultas={tabsOcultas}
          orientation="vertical"
          className="flex-col items-stretch gap-4 md:gap-6 md:flex-row md:items-start"
        >
          <TabsList className="hidden md:flex w-full shrink-0 items-stretch gap-0.5 rounded-xl border border-border/60 bg-card p-2 md:w-56">
            <div className={groupLabelClass}>Consultorio</div>
            <TabsTrigger value="practica" className={navItemClass}>
              <Building2 className="size-4" />
              Mi práctica
            </TabsTrigger>
            <TabsTrigger value="coberturas" className={navItemClass}>
              <ShieldCheck className="size-4" />
              Coberturas
            </TabsTrigger>
            {arancelesHabilitados && (
              <TabsTrigger value="aranceles" className={navItemClass}>
                <ReceiptText className="size-4" />
                Aranceles
              </TabsTrigger>
            )}
            <TabsTrigger value="usuarios" className={navItemClass}>
              <Users className="size-4" />
              Usuarios
            </TabsTrigger>
            <TabsTrigger value="mensajeria" className={navItemClass}>
              <MessageSquare className="size-4" />
              Mensajería
            </TabsTrigger>
            {plataformaTeleconsulta && (
              <TabsTrigger value="teleconsulta" className={navItemClass}>
                <Video className="size-4" />
                Teleconsulta
              </TabsTrigger>
            )}
            {iaHabilitada && (
              <TabsTrigger value="dictado" className={navItemClass}>
                <Mic className="size-4" />
                Dictado e IA
              </TabsTrigger>
            )}

            <div className={groupLabelClass}>Cuenta</div>
            <TabsTrigger value="perfil" className={navItemClass}>
              <User className="size-4" />
              Mi perfil
            </TabsTrigger>
            <TabsTrigger value="visibilidad" className={navItemClass}>
              <Eye className="size-4" />
              Perfil público
            </TabsTrigger>
            <TabsTrigger value="agenda" className={navItemClass}>
              <CalendarDays className="size-4" />
              Agenda pública
            </TabsTrigger>
            <TabsTrigger value="seguridad" className={navItemClass}>
              <Lock className="size-4" />
              Seguridad
            </TabsTrigger>
            <TabsTrigger value="plan" className={navItemClass}>
              <Sparkles className="size-4" />
              Mi plan
            </TabsTrigger>
            <TabsTrigger value="datos" className={navItemClass}>
              <Database className="size-4" />
              Mis datos
            </TabsTrigger>
          </TabsList>

          <TabsContent value="practica" className="w-full">
            <MiPracticaSettings
              puedeCrearLugarVirtual={teleconsulta.lugarVirtual}
              puedePasarATeleconsulta={teleconsulta.pasarPresenciales}
              initialLugares={lugares}
              initialBlocks={blocks}
              initialSlotDurationMinutes={user.slotDurationMinutes}
              initialSobreturnosHabilitados={user.sobreturnosHabilitados}
            />
          </TabsContent>
          <TabsContent value="coberturas" className="w-full">
            <CoberturasSettings
              prepagas={prepagas}
              initialElegidas={prepagasDelDoctor}
              initialMontoConsultaParticular={user.montoConsultaParticular}
              mostrarTeleconsulta={teleconsulta.habilitada}
            />
          </TabsContent>
          {arancelesHabilitados && (
            <TabsContent value="aranceles" className="w-full">
              <ArancelesSettings
                practicas={practicasOdontologicas}
                initialAranceles={Object.fromEntries(aranceles.map((a) => [a.practicaId, a.monto]))}
              />
            </TabsContent>
          )}
          <TabsContent value="usuarios" className="w-full">
            <SecretaryUsers initialSecretarias={initialSecretarias} lugares={lugares} />
          </TabsContent>
          <TabsContent value="mensajeria" className="w-full">
            <MessagingSettings
              initialMensajeTemplate={user.mensajeTemplate}
              initialMensajeTemplateVirtual={user.mensajeTemplateVirtual}
              initialMensajeTemplatePasoTeleconsulta={user.mensajeTemplatePasoTeleconsulta}
              puedePasarATeleconsulta={teleconsulta.pasarPresenciales}
              tieneTeleconsulta={teleconsulta.habilitada}
              initialMensajeriaHabilitada={user.mensajeriaHabilitada}
              initialRecordatorioAutoEnviado={user.recordatorioAutoEnviado}
              initialMensajeTemplateCancelado={user.mensajeTemplateCancelado}
              initialMensajeTemplateAplazado={user.mensajeTemplateAplazado}
            />
          </TabsContent>
          {plataformaTeleconsulta && (
            <TabsContent value="teleconsulta" className="w-full">
              <TeleconsultaSettings
                initialConfig={{
                  teleconsultaHabilitada: user.teleconsultaHabilitada,
                  teleconsultaPasarPresenciales: user.teleconsultaPasarPresenciales,
                  teleconsultaLugarVirtual: user.teleconsultaLugarVirtual,
                }}
                initialTieneLugarVirtual={lugares.some((l) => l.tipo === "VIRTUAL")}
                incluidaEnPlan={premiumTeleconsulta}
                initialCobro={{
                  teleconsultaCobro: user.teleconsultaCobro,
                  aliasCobro: user.aliasCobro,
                  montoTeleconsulta: user.montoTeleconsulta,
                  montoTeleconsultaUsaParticular: user.montoTeleconsultaUsaParticular,
                }}
                montoConsultaParticular={user.montoConsultaParticular}
                coberturas={{
                  total: prepagasDelDoctor.length,
                  conTeleconsulta: prepagasDelDoctor.filter((p) => p.aceptaTeleconsulta).length,
                }}
              />
            </TabsContent>
          )}
          {iaHabilitada && (
            <TabsContent value="dictado" className="w-full">
              <DictadoSettings
                initialResumenAutomatico={user.resumenAutomatico}
                initialResumenAutoAntecedentes={user.resumenAutoAntecedentes}
                initialResumenAutoEvoluciones={user.resumenAutoEvoluciones}
                transcripcionHabilitada={iaHabilitada}
                grupo={grupoEspecialidad(user.especialidad)}
              />
            </TabsContent>
          )}
          <TabsContent value="perfil" className="w-full">
            <MiPerfilSettings
              initialFotoPerfilBase64={foto?.fotoPerfilBase64 ?? null}
              initialModeracionFoto={moderacion.foto}
              initialTituloCortesia={user.tituloCortesia}
              initialNombre={user.nombre}
              initialApellido={user.apellido}
              initialEspecialidad={user.especialidad}
              initialNroMatricula={user.nroMatricula}
            />
          </TabsContent>
          <TabsContent value="visibilidad" className="w-full">
            <PerfilPublicoSettings
              nombreMedico={nombreMedico}
              initialPerfilPublico={user.perfilPublico}
              perfilPublicado={user.perfilPublicadoAt !== null}
              lugares={lugaresConHorarios}
              initialBiografia={user.biografia}
              montoConsultaParticular={user.montoConsultaParticular}
              initialMontoConsultaVisible={user.montoConsultaVisible}
              initialModeracion={moderacion}
              initialRedes={redesDeUsuario(user)}
              reservaPublicaHabilitada={user.reservaPublicaHabilitada}
              initialPublicSlug={user.publicSlug}
              fueraDelDirectorioMotivo={fueraDelDirectorioMotivo}
            />
          </TabsContent>
          <TabsContent value="agenda" className="w-full">
            <AgendaPublicaSettings
              nombreMedico={nombreMedico}
              lugares={lugaresConHorarios}
              montoConsultaParticular={user.montoConsultaParticular}
              initialReservaPublicaHabilitada={user.reservaPublicaHabilitada}
              initialReservaPublicaSemanas={user.reservaPublicaSemanas}
              initialPublicSlug={user.publicSlug}
              fueraDelDirectorioMotivo={fueraDelDirectorioMotivo}
              initialSena={{
                senaHabilitada: user.senaHabilitada,
                senaPorcentaje: user.senaPorcentaje,
                senaSoloParticulares: user.senaSoloParticulares,
                senaDevolucionHoras: user.senaDevolucionHoras,
                aliasCobro: user.aliasCobro,
                titularCobro: user.titularCobro,
              }}
            />
          </TabsContent>
          <TabsContent value="seguridad" className="w-full">
            <SeguridadSettings email={user.email} />
          </TabsContent>
          <TabsContent value="plan" className="w-full">
            <PlanSettings
              plan={user.plan}
              trialEndsAt={user.trialEndsAt?.toISOString() ?? null}
              diasRestantesDeTrial={diasRestantesDeTrial(user)}
              planDuracion={user.planDuracion}
              planEndsAt={user.planEndsAt?.toISOString() ?? null}
              sinVencimiento={user.bonificado}
              mpPreapprovalId={user.mpPreapprovalId}
              mpPreapprovalStatus={mpPreapprovalStatus}
              pagoEnGracia={user.pagoEnGracia}
              graciaVenceEl={user.graciaVenceEl?.toISOString() ?? null}
              teleconsultaDisponible={plataformaTeleconsulta}
              mpPayerEmail={user.mpPayerEmail ?? user.email}
            />
          </TabsContent>
          <TabsContent value="datos" className="w-full">
            <div className="flex w-full flex-col gap-5">
              <ExportSettings />
              {/* Destino del acceso rápido "Importá tus historias clínicas" del dashboard. */}
              <div id="importar-hc" className="scroll-mt-24">
                <ImportacionSettings importaciones={importaciones} puedeImportar={esActivo(user)} />
              </div>
              <BajaCuentaSettings
                tieneSuscripcion={
                  !!user.mpPreapprovalId && !!mpPreapprovalStatus && mpPreapprovalStatus !== "CANCELLED"
                }
              />
            </div>
          </TabsContent>
        </ConfiguracionTabs>
      </div>
    </PageEnter>
  );
}
