// ── Picos de consumo por tractor ───────────────────────────────
// Agrupa los consumos por tractor y día, calcula el rendimiento diario
// y lo compara contra el promedio histórico del tractor en el MISMO trabajo
// (todos los demás días registrados en ese trabajo).
//
// - Tractores con horómetro funcionando: L/hr del día (litros ÷ horas).
// - Tractores sin horómetro (#5, #6, #7): litros por día.
// - Días con varios trabajos distintos se grafican pero no se evalúan.

export const TRACTORES_PICOS = [
  "Tractor #1", "Tractor #2", "Tractor #3", "Tractor #4",
  "Tractor #5", "Tractor #6", "Tractor #7",
];
export const TRACTORES_SIN_HOROMETRO = ["Tractor #5", "Tractor #6", "Tractor #7"];

export const PICO_UMBRAL = 0.30;   // 30 % arriba del promedio
export const PICO_MIN_HIST = 1;    // basta con otro día en ese trabajo para comparar
const MAX_HORAS_DIA = 24;          // horas mayores se consideran error de captura

function fechaStr(d) {
  if (!d) return "";
  if (typeof d === "number") return new Date((d - 25569) * 86400 * 1000).toISOString().slice(0, 10);
  return String(d).slice(0, 10);
}

export function calcularPicos(consumos) {
  const porTractor = {};

  TRACTORES_PICOS.forEach(unidad => {
    const sinHoro = TRACTORES_SIN_HOROMETRO.includes(unidad);
    const dias = {};

    consumos.forEach(c => {
      if (c.unidad !== unidad) return;
      const fecha = fechaStr(c.fecha);
      const litros = Number(c.litros);
      if (!fecha || !(litros > 0)) return;
      const horas = Number(c.horas);
      const horasOk = horas > 0 && horas <= MAX_HORAS_DIA;
      if (!sinHoro && !horasOk) return; // sin horas válidas no hay L/hr
      if (!dias[fecha]) dias[fecha] = { fecha, litros: 0, horas: 0, trabajos: new Set(), registros: 0 };
      const d = dias[fecha];
      d.litros += litros;
      if (horasOk) d.horas += horas;
      d.trabajos.add((c.trabajo || "Sin trabajo").trim());
      d.registros += 1;
    });

    const lista = Object.values(dias)
      .map(d => {
        const trabajos = [...d.trabajos];
        const trabajo = trabajos.length === 1 ? trabajos[0] : "Varios";
        const valor = sinHoro ? d.litros : (d.horas > 0 ? d.litros / d.horas : null);
        return { fecha: d.fecha, litros: d.litros, horas: d.horas, trabajo, valor, registros: d.registros };
      })
      .filter(d => d.valor !== null)
      .sort((a, b) => a.fecha.localeCompare(b.fecha));

    // Promedio histórico por trabajo: todos los demás días del tractor en ese trabajo
    const porTrabajo = {};
    lista.forEach(d => { (porTrabajo[d.trabajo] = porTrabajo[d.trabajo] || []).push(d.valor); });
    lista.forEach(d => {
      d.promedio = null; d.pct = null; d.pico = false; d.evaluable = false;
      if (d.trabajo === "Varios" || d.trabajo === "Sin trabajo") return;
      const vals = porTrabajo[d.trabajo];
      const otros = vals.length - 1;
      if (otros < PICO_MIN_HIST) return;
      const prom = (vals.reduce((s, v) => s + v, 0) - d.valor) / otros;
      d.promedio = prom;
      d.pct = prom > 0 ? (d.valor - prom) / prom : null;
      d.pico = d.pct !== null && d.pct > PICO_UMBRAL;
      d.evaluable = true;
    });

    if (lista.length > 0) {
      porTractor[unidad] = {
        unidad,
        unidadMedida: sinHoro ? "L/día" : "L/hr",
        dias: lista,
        trabajos: [...new Set(lista.map(d => d.trabajo))],
      };
    }
  });

  const picos = Object.values(porTractor)
    .flatMap(t => t.dias.filter(d => d.pico).map(d => ({ ...d, unidad: t.unidad, unidadMedida: t.unidadMedida })))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));

  return { porTractor, picos };
}
