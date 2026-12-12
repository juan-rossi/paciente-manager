import { describe, expect, it } from "vitest";
import {
  especialidadesParaTitulo,
  grupoEspecialidad,
  limitesDictado,
  usaExamenFisico,
  usaFotosClinicas,
  usaProcedimientos,
} from "./especialidad";

describe("grupoEspecialidad", () => {
  it("pediatría y sus subespecialidades médicas van al grupo pediátrico", () => {
    expect(grupoEspecialidad("PEDIATRIA")).toBe("PEDIATRICA");
    expect(grupoEspecialidad("CARDIOLOGIA_INFANTIL")).toBe("PEDIATRICA");
    expect(grupoEspecialidad("PSIQUIATRIA_INFANTIL_Y_ADOLESCENTE")).toBe("PSIQUIATRICA");
    expect(grupoEspecialidad("ODONTOPEDIATRIA")).toBe("ODONTOLOGICA");
    expect(grupoEspecialidad(null)).toBe("MEDICA");
  });

  it("ginecología, obstetricia, mastología y fertilidad van a salud de la mujer", () => {
    expect(grupoEspecialidad("GINECOLOGIA")).toBe("GINECOLOGICA");
    expect(grupoEspecialidad("OBSTETRICIA")).toBe("GINECOLOGICA");
    expect(grupoEspecialidad("MASTOLOGIA")).toBe("GINECOLOGICA");
    expect(grupoEspecialidad("MEDICINA_REPRODUCTIVA_FERTILIDAD")).toBe("GINECOLOGICA");
    expect(usaExamenFisico("GINECOLOGIA")).toBe(true);
  });

  it("los pediatras usan examen físico", () => {
    expect(usaExamenFisico("PEDIATRIA")).toBe(true);
  });

  it("psiquiatría es su propio grupo, con examen psíquico en vez de físico", () => {
    expect(grupoEspecialidad("PSIQUIATRIA")).toBe("PSIQUIATRICA");
    expect(usaExamenFisico("PSIQUIATRIA")).toBe(false);
    expect(usaExamenFisico("PSIQUIATRIA_INFANTIL_Y_ADOLESCENTE")).toBe(false);
  });

  it("nutrición es su propio grupo, con evaluación nutricional en vez de examen físico", () => {
    expect(grupoEspecialidad("NUTRICION")).toBe("NUTRICION");
    expect(usaExamenFisico("NUTRICION")).toBe(false);
    expect(especialidadesParaTitulo("LIC").map((o) => o.value)).toContain("NUTRICION");
    expect(especialidadesParaTitulo("DR").map((o) => o.value)).toContain("NUTRICION");
  });

  it("oftalmología, ORL y dermatología usan su examen de órgano", () => {
    expect(grupoEspecialidad("OFTALMOLOGIA")).toBe("OFTALMOLOGICA");
    expect(grupoEspecialidad("OTORRINOLARINGOLOGIA")).toBe("ORL");
    expect(grupoEspecialidad("DERMATOLOGIA")).toBe("DERMATOLOGICA");
    for (const e of ["OFTALMOLOGIA", "OTORRINOLARINGOLOGIA", "DERMATOLOGIA"] as const) {
      expect(usaExamenFisico(e)).toBe(false);
      expect(especialidadesParaTitulo("DR").map((o) => o.value)).toContain(e);
    }
  });

  it("locomotor usa examen osteoarticular; oncología sigue con el físico", () => {
    for (const e of ["TRAUMATOLOGIA_Y_ORTOPEDIA", "MEDICINA_DEL_DEPORTE", "REUMATOLOGIA", "MEDICINA_DEL_DOLOR"] as const) {
      expect(grupoEspecialidad(e)).toBe("LOCOMOTOR");
      expect(usaExamenFisico(e)).toBe(false);
    }
    expect(grupoEspecialidad("REUMATOLOGIA_INFANTIL")).toBe("PEDIATRICA");
    for (const e of ["ONCOLOGIA", "HEMATOLOGIA", "MEDICINA_PALIATIVA"] as const) {
      expect(grupoEspecialidad(e)).toBe("ONCOLOGICA");
      expect(usaExamenFisico(e)).toBe(true);
    }
  });

  it("kinesiología es su propio grupo, con evaluación kinésica en vez de examen físico", () => {
    expect(grupoEspecialidad("KINESIOLOGIA")).toBe("KINESIOLOGIA");
    expect(usaExamenFisico("KINESIOLOGIA")).toBe(false);
    // El fisiatra es médico: sigue en aparato locomotor.
    expect(grupoEspecialidad("MEDICINA_FISICA_Y_REHABILITACION_FISIATRIA")).toBe("LOCOMOTOR");
  });

  it("Klgo./Klga. solo ofrecen kinesiología; Lic. y Dr. también la ofrecen", () => {
    expect(especialidadesParaTitulo("KLGO").map((o) => o.value)).toEqual(["KINESIOLOGIA"]);
    expect(especialidadesParaTitulo("KLGA").map((o) => o.value)).toEqual(["KINESIOLOGIA"]);
    expect(especialidadesParaTitulo("LIC").map((o) => o.value)).toContain("KINESIOLOGIA");
    expect(especialidadesParaTitulo("").map((o) => o.value)).toContain("KINESIOLOGIA");
    expect(especialidadesParaTitulo("DR").map((o) => o.value)).toContain("KINESIOLOGIA");
    expect(especialidadesParaTitulo("OD").map((o) => o.value)).not.toContain("KINESIOLOGIA");
    expect(especialidadesParaTitulo("PSIC").map((o) => o.value)).not.toContain("KINESIOLOGIA");
  });

  it("geriatría es su propio grupo y sigue con el examen físico", () => {
    expect(grupoEspecialidad("GERIATRIA")).toBe("GERIATRICA");
    expect(usaExamenFisico("GERIATRIA")).toBe(true);
    expect(especialidadesParaTitulo("DR").map((o) => o.value)).toContain("GERIATRIA");
  });

  it("neumonología es su propio grupo y sigue con el examen físico; la infantil queda en pediatría", () => {
    expect(grupoEspecialidad("NEUMONOLOGIA")).toBe("RESPIRATORIA");
    expect(usaExamenFisico("NEUMONOLOGIA")).toBe(true);
    expect(grupoEspecialidad("NEUMONOLOGIA_INFANTIL")).toBe("PEDIATRICA");
    expect(especialidadesParaTitulo("DR").map((o) => o.value)).toContain("NEUMONOLOGIA");
  });

  it("urología es su propio grupo y sigue con el examen físico", () => {
    expect(grupoEspecialidad("UROLOGIA")).toBe("UROLOGICA");
    expect(usaExamenFisico("UROLOGIA")).toBe(true);
    expect(especialidadesParaTitulo("DR").map((o) => o.value)).toContain("UROLOGIA");
  });

  it("neurología es su propio grupo y sigue con el examen físico; la infantil queda en pediatría", () => {
    expect(grupoEspecialidad("NEUROLOGIA")).toBe("NEUROLOGICA");
    expect(usaExamenFisico("NEUROLOGIA")).toBe(true);
    expect(grupoEspecialidad("NEUROLOGIA_INFANTIL")).toBe("PEDIATRICA");
    expect(especialidadesParaTitulo("DR").map((o) => o.value)).toContain("NEUROLOGIA");
  });

  it("cirugía plástica es su propio grupo, con examen físico, fotos y procedimientos", () => {
    expect(grupoEspecialidad("CIRUGIA_PLASTICA_ESTETICA_Y_REPARADORA")).toBe("ESTETICA");
    expect(usaExamenFisico("CIRUGIA_PLASTICA_ESTETICA_Y_REPARADORA")).toBe(true);
    expect(usaFotosClinicas("ESTETICA")).toBe(true);
    expect(usaFotosClinicas("DERMATOLOGICA")).toBe(true);
    expect(usaFotosClinicas("MEDICA")).toBe(false);
    expect(usaProcedimientos("ESTETICA")).toBe(true);
    expect(usaProcedimientos("DERMATOLOGICA")).toBe(false);
    expect(especialidadesParaTitulo("DR").map((o) => o.value)).toContain("CIRUGIA_PLASTICA_ESTETICA_Y_REPARADORA");
    expect(especialidadesParaTitulo("OD").map((o) => o.value)).not.toContain("CIRUGIA_PLASTICA_ESTETICA_Y_REPARADORA");
  });

  it("psicólogos y psiquiatras dictan hasta una hora; el resto, 10 minutos", () => {
    expect(limitesDictado("PSICOLOGIA").maxGrabacionSegundos).toBe(60 * 60);
    expect(limitesDictado("PSIQUIATRIA").maxGrabacionSegundos).toBe(60 * 60);
    expect(limitesDictado("PSIQUIATRIA_INFANTIL_Y_ADOLESCENTE").maxGrabacionSegundos).toBe(60 * 60);
    expect(limitesDictado("CLINICA_MEDICA").maxGrabacionSegundos).toBe(10 * 60);
  });
});

describe("especialidadesParaTitulo", () => {
  it("un médico puede elegir pediatría; un odontólogo no", () => {
    expect(especialidadesParaTitulo("DR").map((o) => o.value)).toContain("PEDIATRIA");
    expect(especialidadesParaTitulo("").map((o) => o.value)).toContain("NEUROLOGIA_INFANTIL");
    expect(especialidadesParaTitulo("OD").map((o) => o.value)).not.toContain("PEDIATRIA");
    expect(especialidadesParaTitulo("DRA").map((o) => o.value)).toContain("OBSTETRICIA");
    expect(especialidadesParaTitulo("PSIC").map((o) => o.value)).not.toContain("GINECOLOGIA");
    expect(especialidadesParaTitulo("DR").map((o) => o.value)).toContain("PSIQUIATRIA");
    expect(especialidadesParaTitulo("PSIC").map((o) => o.value)).not.toContain("PSIQUIATRIA");
  });
});
