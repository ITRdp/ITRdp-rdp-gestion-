import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ReportesSnapshot } from "@/lib/reportes-types";
import { DOW_LABELS } from "@/lib/reportes-types";
import { MATTER_PROCEDURE_TYPES, MATTER_STATUSES, labelOf } from "@/lib/catalogs";
import { semaforoMeta } from "@/lib/semaforo-config";

export async function GET(req: NextRequest) {
  await requireMember();
  const supabase = await createClient();
  const sp = req.nextUrl.searchParams;
  const from = sp.get("from");
  const to = sp.get("to");
  const scope = sp.get("alcance") === "mis" ? "mis" : "todos";
  const lawyerId = sp.get("abogado");
  const matterType = sp.get("tipo");

  const { data, error } = await supabase.rpc("rpc_reportes_snapshot", {
    p_from: from || null,
    p_to: to || null,
    p_scope: scope,
    p_lawyer_id: lawyerId || null,
    p_matter_type: matterType || null,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "No se pudo generar el reporte" },
      { status: 500 },
    );
  }

  const snap = data as ReportesSnapshot;
  const wb = new ExcelJS.Workbook();
  wb.creator = "RDP Gestión";
  wb.created = new Date();

  const resumen = wb.addWorksheet("Resumen ejecutivo");
  resumen.addRow(["Indicador", "Valor"]);
  const r = snap.resumen;
  const resumenRows: [string, string | number][] = [
    ["Periodo desde", r.periodo_from],
    ["Periodo hasta", r.periodo_to],
    ["Activos asignados", r.activos],
    ["Abiertos en periodo", r.abiertos_periodo],
    ["Cerrados en periodo", r.cerrados_periodo],
    ["Cerrados a tiempo", r.cerrados_a_tiempo],
    ["% a tiempo", r.pct_a_tiempo ?? "—"],
    ["Vencidos (activos)", r.vencidos_activos],
    ["Urgentes (activos)", r.urgentes_activos],
    ["Reaperturas en periodo", r.reaperturas_periodo],
  ];
  for (const row of resumenRows) resumen.addRow(row);

  const evo = wb.addWorksheet("Evolución mensual");
  evo.addRow(["Mes", "Abiertos", "Cerrados"]);
  for (const m of snap.evolucion_mensual ?? []) {
    evo.addRow([m.month, m.abiertos, m.cerrados]);
  }

  const est = wb.addWorksheet("Por estado");
  est.addRow(["Estado", "Cantidad"]);
  for (const s of snap.por_estado ?? []) {
    est.addRow([labelOf(MATTER_STATUSES, s.status) || s.status, s.n]);
  }

  const act = wb.addWorksheet("Actuaciones lun-vie");
  act.addRow(["Día", "Actuaciones"]);
  for (const d of snap.actuaciones_lun_vie ?? []) {
    act.addRow([DOW_LABELS[d.dow] ?? d.dow, d.n]);
  }

  const sem = wb.addWorksheet("Semáforo");
  sem.addRow(["Nivel", "Activos"]);
  for (const s of snap.por_semaforo ?? []) {
    sem.addRow([semaforoMeta(s.level).shortLabel, s.n]);
  }

  const ef = wb.addWorksheet("Eficiencia por tipo");
  ef.addRow([
    "Tipo",
    "Activos",
    "Antigüedad media (háb.)",
    "Cerrados a tiempo",
    "Cerrados con plazo",
    "% a tiempo",
  ]);
  for (const t of snap.eficiencia_por_tipo ?? []) {
    ef.addRow([
      labelOf(MATTER_PROCEDURE_TYPES, t.matter_type) || t.matter_type,
      t.activos,
      t.avg_age_business_days ?? "—",
      t.cerrados_a_tiempo,
      t.cerrados_con_plazo,
      t.pct_a_tiempo ?? "—",
    ]);
  }

  const cal = wb.addWorksheet("Calidad");
  cal.addRow(["Indicador", "Valor"]);
  cal.addRow(["Tasa de cierre (%)", snap.calidad?.tasa_cierre ?? "—"]);
  cal.addRow(["Tasa de vencimiento (%)", snap.calidad?.tasa_vencimiento ?? "—"]);
  cal.addRow(["Reaperturas", snap.calidad?.reaperturas ?? 0]);
  cal.addRow([
    "Antigüedad media activos (háb.)",
    snap.calidad?.avg_age_activos ?? "—",
  ]);

  // Detalle asuntos
  const { data: board } = await supabase.rpc("rpc_matters_board", {
    p_scope: scope,
    p_matter_type: matterType || null,
    p_lawyer_id: lawyerId || null,
  });
  const det = wb.addWorksheet("Asuntos");
  det.addRow([
    "Código",
    "Título",
    "Cliente",
    "Tipo",
    "Estado",
    "Semáforo",
    "Días háb. rest.",
    "Responsable",
    "Despacho / Entidad",
    "Apertura",
    "Vencimiento",
    "Cierre",
    "Antigüedad háb.",
  ]);
  for (const m of board ?? []) {
    det.addRow([
      m.code,
      m.title,
      m.client_name,
      m.matter_type,
      m.status,
      m.semaforo_level,
      m.days_remaining ?? "",
      m.responsible_name,
      m.court_name ?? "",
      m.opened_at ?? "",
      m.procedural_deadline ?? "",
      m.closed_at ?? "",
      m.age_business_days ?? "",
    ]);
  }

  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="rdp-reportes.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
