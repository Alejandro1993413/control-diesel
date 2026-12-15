import { useState, useMemo } from "react";
import { PICO_UMBRAL, PICO_VENTANA } from "./picos";

const card = { background: "#18181b", border: "1px solid #27272a", borderRadius: 16, padding: 20 };
const MAX_DIAS = 30;

function fmtDia(f) {
  const d = new Date(f + "T12:00:00");
  return d.toLocaleDateString("es-MX", { day: "2-digit", month: "short" });
}

function colorDia(d) {
  if (d.pico) return "#ef4444";
  if (d.evaluable) return "#f59e0b";
  return "#52525b";
}

function Grafica({ dias, medida }) {
  const [sel, setSel] = useState(null);
  if (dias.length === 0) {
    return <div style={{ textAlign: "center", padding: "40px 0", color: "#52525b", fontSize: 13 }}>Sin días con datos para este filtro.</div>;
  }
  const W = 640, H = 240, padL = 36, padR = 8, padT = 22, padB = 34;
  const maxV = Math.max(...dias.map(d => Math.max(d.valor, d.promedio || 0))) * 1.15;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const slot = plotW / dias.length;
  const bw = Math.max(4, Math.min(26, slot * 0.7));
  const y = v => padT + plotH - (v / maxV) * plotH;
  const ticks = 4;
  const etiquetaCada = Math.ceil(dias.length / 8);
  const activo = sel !== null ? dias[sel] : null;

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }}>
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const v = (maxV / ticks) * i;
          return (
            <g key={i}>
              <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} stroke="#27272a" strokeWidth="1" />
              <text x={padL - 6} y={y(v) + 3} fill="#71717a" fontSize="10" textAnchor="end">{Math.round(v)}</text>
            </g>
          );
        })}
        {dias.map((d, i) => {
          const cx = padL + slot * i + slot / 2;
          return (
            <g key={d.fecha} onClick={() => setSel(sel === i ? null : i)} style={{ cursor: "pointer" }}>
              <rect x={cx - slot / 2} y={padT} width={slot} height={plotH} fill={sel === i ? "#27272a" : "transparent"} />
              <rect x={cx - bw / 2} y={y(d.valor)} width={bw} height={Math.max(1, padT + plotH - y(d.valor))} rx="3" fill={colorDia(d)} />
              {d.promedio !== null && (
                <line x1={cx - bw / 2 - 3} x2={cx + bw / 2 + 3} y1={y(d.promedio)} y2={y(d.promedio)} stroke="#f4f4f5" strokeWidth="2" />
              )}
              {d.pico && (
                <text x={cx} y={y(d.valor) - 5} fill="#fca5a5" fontSize="10" fontWeight="700" textAnchor="middle">+{Math.round(d.pct * 100)}%</text>
              )}
              {i % etiquetaCada === 0 && (
                <text x={cx} y={H - padB + 16} fill="#71717a" fontSize="10" textAnchor="middle">{fmtDia(d.fecha)}</text>
              )}
            </g>
          );
        })}
        <text x={padL} y={12} fill="#71717a" fontSize="10">{medida}</text>
      </svg>

      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 11, color: "#a1a1aa", marginTop: 8 }}>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: "#f59e0b", marginRight: 5 }} />Normal</span>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: "#ef4444", marginRight: 5 }} />Pico</span>
        <span><span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 2, background: "#52525b", marginRight: 5 }} />Sin comparar (varios trabajos o poco historial)</span>
        <span><span style={{ display: "inline-block", width: 12, height: 2, background: "#f4f4f5", marginRight: 5, verticalAlign: "middle" }} />Promedio en ese trabajo</span>
      </div>

      {activo ? (
        <div style={{ marginTop: 12, background: "#27272a", borderRadius: 10, padding: "10px 14px", fontSize: 12, color: "#e4e4e7" }}>
          <b>{formatoLargo(activo.fecha)}</b> · {activo.trabajo}<br />
          {activo.valor.toFixed(1)} {medida}
          {medida === "L/hr" && <> ({activo.litros} L en {activo.horas} hr)</>}
          {activo.promedio !== null
            ? <> · promedio {activo.promedio.toFixed(1)} {medida} ({activo.pct >= 0 ? "+" : ""}{Math.round(activo.pct * 100)}%)</>
            : <> · {activo.trabajo === "Varios" ? "día con varios trabajos, no se compara" : "todavía no hay suficiente historial en este trabajo"}</>}
        </div>
      ) : (
        <div style={{ marginTop: 10, fontSize: 11, color: "#52525b" }}>Toca una barra para ver el detalle del día.</div>
      )}
    </div>
  );
}

function formatoLargo(f) {
  return new Date(f + "T12:00:00").toLocaleDateString("es-MX", { weekday: "short", day: "2-digit", month: "short" });
}

export default function PicosTab({ datos }) {
  const tractores = Object.keys(datos.porTractor);
  const [tractor, setTractor] = useState(tractores[0] || "");
  const [trabajo, setTrabajo] = useState("Todos");

  const info = datos.porTractor[tractor];
  const trabajosTractor = info ? ["Todos", ...info.trabajos.filter(t => t !== "Sin trabajo")] : ["Todos"];

  const diasFiltrados = useMemo(() => {
    if (!info) return [];
    const base = trabajo === "Todos" ? info.dias : info.dias.filter(d => d.trabajo === trabajo);
    return base.slice(-MAX_DIAS);
  }, [info, trabajo]);

  const picosRecientes = datos.picos.slice(0, 15);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ fontSize: 13, color: "#71717a" }}>
        Consumo diario por tractor. Un día se marca como <b style={{ color: "#fca5a5" }}>pico</b> cuando gasta más de {Math.round(PICO_UMBRAL * 100)}% arriba
        del promedio de sus últimos {PICO_VENTANA} días <b>en el mismo trabajo</b>. Tractores 1–4 en L/hr; 5, 6 y 7 (sin horómetro) en litros por día.
      </div>

      <div style={card}>
        <div style={{ fontSize: 14, fontWeight: 800, color: picosRecientes.length ? "#ef4444" : "#71717a", marginBottom: 12 }}>
          🔺 Picos detectados {picosRecientes.length > 0 && <span style={{ fontWeight: 500, color: "#71717a", fontSize: 12 }}>(más recientes primero)</span>}
        </div>
        {picosRecientes.length === 0 ? (
          <div style={{ fontSize: 12, color: "#52525b", textAlign: "center", padding: "12px 0" }}>Sin picos ✓</div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {picosRecientes.map(p => (
              <button key={p.unidad + p.fecha} onClick={() => { setTractor(p.unidad); setTrabajo(p.trabajo); }}
                style={{ textAlign: "left", background: "#1c0000", border: "1px solid #991b1b60", borderRadius: 10, padding: "8px 12px", color: "#fca5a5", fontSize: 12, cursor: "pointer" }}>
                <b>{p.unidad}</b> · {formatoLargo(p.fecha)} · {p.trabajo}: {p.valor.toFixed(1)} {p.unidadMedida} vs {p.promedio.toFixed(1)} promedio
                <b style={{ marginLeft: 6 }}>+{Math.round(p.pct * 100)}%</b>
              </button>
            ))}
          </div>
        )}
      </div>

      <div style={card}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
          {tractores.map(t => (
            <button key={t} className={"pill-btn" + (t === tractor ? " active" : "")} onClick={() => { setTractor(t); setTrabajo("Todos"); }}>
              {t.replace("Tractor ", "")}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
          <span style={{ fontSize: 12, color: "#71717a" }}>Trabajo:</span>
          <select value={trabajo} onChange={e => setTrabajo(e.target.value)}
            style={{ background: "#27272a", border: "1px solid #3f3f46", color: "#f4f4f5", borderRadius: 8, padding: "6px 10px", fontSize: 12 }}>
            {trabajosTractor.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <span style={{ fontSize: 11, color: "#52525b" }}>últimos {MAX_DIAS} días con datos</span>
        </div>
        {info
          ? <Grafica key={tractor + trabajo} dias={diasFiltrados} medida={info.unidadMedida} />
          : <div style={{ textAlign: "center", padding: "40px 0", color: "#52525b", fontSize: 13 }}>Sin registros aún.</div>}
      </div>
    </div>
  );
}
