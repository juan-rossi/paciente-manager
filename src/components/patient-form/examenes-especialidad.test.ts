import { describe, expect, it } from "vitest";
import { datosExamen, datosExamenesParaCopia, examenEspecialidad, EXAMENES_ESPECIALIDAD } from "./examenes-especialidad";
import { emptyPatientFormValues } from "./utils";

const TEXT_FIELDS_PARA_TEST = Object.keys(emptyPatientFormValues());

describe("examenEspecialidad", () => {
  it("oftalmología, ORL y dermatología tienen su examen; el resto no", () => {
    expect(examenEspecialidad("OFTALMOLOGICA")?.titulo).toBe("Examen oftalmológico");
    expect(examenEspecialidad("ORL")?.titulo).toBe("Examen otorrinolaringológico");
    expect(examenEspecialidad("DERMATOLOGICA")?.titulo).toBe("Examen dermatológico");
    expect(examenEspecialidad("KINESIOLOGIA")?.titulo).toBe("Evaluación kinésica");
    expect(examenEspecialidad("NEUROLOGICA")?.titulo).toBe("Examen neurológico");
    expect(examenEspecialidad("UROLOGICA")?.titulo).toBe("Examen urológico");
    expect(examenEspecialidad("MEDICA")).toBeNull();
  });

  it("todos los campos de los exámenes se guardan con el formulario", () => {
    for (const examen of EXAMENES_ESPECIALIDAD) {
      for (const s of examen.secciones) {
        for (const f of s.bilaterales ?? []) {
          expect(TEXT_FIELDS_PARA_TEST).toContain(f.derecho);
          expect(TEXT_FIELDS_PARA_TEST).toContain(f.izquierdo);
        }
        for (const c of s.campos ?? []) expect(TEXT_FIELDS_PARA_TEST).toContain(c.campo);
      }
    }
  });
});

describe("datosExamen", () => {
  it("arma las filas bilaterales como OD/OI y omite lo vacío", () => {
    const examen = examenEspecialidad("OFTALMOLOGICA")!;
    expect(
      datosExamen(examen, { ofPioOd: "16", ofPioOi: "18", ofAvScOd: "5/10", ofAvScOi: "", ofPupilas: "Isocóricas" })
    ).toEqual([
      { label: "AV sin corrección", value: "OD: 5/10" },
      { label: "Presión intraocular", value: "OD: 16 · OI: 18" },
      { label: "Pupilas", value: "Isocóricas" },
    ]);
  });
});

describe("datosExamenesParaCopia", () => {
  const paciente = { locEva: "6", locMovilidad: "Flexión 90°", kinPostura: "Escoliosis leve" };

  it("los campos compartidos salen una sola vez, en el examen de la especialidad actual", () => {
    const kine = datosExamenesParaCopia("KINESIOLOGIA", paciente);
    expect(kine[0].titulo).toBe("Evaluación kinésica");
    expect(kine[0].datos.map((d) => d.label)).toEqual(["Escala de dolor (EVA)", "Postura y alineación", "Goniometría"]);
    expect(kine.find((e) => e.titulo === "Examen osteoarticular")?.datos).toEqual([]);

    const trauma = datosExamenesParaCopia("LOCOMOTOR", paciente);
    expect(trauma[0].titulo).toBe("Examen osteoarticular");
    expect(trauma[0].datos.map((d) => d.label)).toEqual(["Escala de dolor (EVA)", "Movilidad"]);
    expect(trauma.find((e) => e.titulo === "Evaluación kinésica")?.datos).toEqual([
      { label: "Postura y alineación", value: "Escoliosis leve" },
    ]);
  });
});
