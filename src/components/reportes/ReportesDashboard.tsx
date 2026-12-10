"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { SectionLabel } from "@/components/asuntos/SectionLabel";
import { SemaforoLegend } from "@/components/asuntos/SemaforoLegend";
import { KpiCard } from "@/components/reportes/KpiCard";
import { Button } from "@/components/ui/button";
import { FormSelect } from "@/components/ui/select";
import {
  MATTER_PROCEDURE_TYPES,
  MATTER_STATUSES,
  labelOf,
} from "@/lib/catalogs";
import { DOW_LABELS, type ReportesSnapshot } from "@/lib/reportes-types";
import { semaforoMeta, type SemaforoLevel } from "@/lib/semaforo-config";

export function ReportesDashboard({
  snapshot,
  lawyers,
}: {
  snapshot: ReportesSnapshot;
  lawyers: { id: string; full_name: string; role: string }[];
}) {
  const router = useRouter();
  const params = useSearchParams();
  const from = params.get("from") ?? snapshot.resumen.periodo_from;
  const to = params.get("to") ?? snapshot.resumen.periodo_to;
  const alcance = params.get("alcance") === "mis" ? "mis" : "todos";
  const abogado = params.get("abogado") ?? "";
  const tipo = params.get("tipo") ?? "";

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (!value) next.delete(key);
    else next.set(key, value);
    router.push(`/reportes?${next.toString()}`);
  }

  const xlsxQs = new URLSearchParams();
  if (from) xlsxQs.set("from", from);
  if (to) xlsxQs.set("to", to);
  xlsxQs.set("alcance", alcance);
  if (abogado) xlsxQs.set("abogado", abogado);
  if (tipo) xlsxQs.set("tipo", tipo);

  const r = snapshot.resumen;
  const maxEvo = Math.max(
    1,
    ...(snapshot.evolucion_mensual ?? []).flatMap((m) => [
      m.abiertos,
      m.cerrados,
    ]),
  );
  const maxAct = Math.max(
    1,
    ...(snapshot.actuaciones_lun_vie ?? []).map((d) => d.n),
  );
  const semCounts = Object.fromEntries(
    (snapshot.por_semaforo ?? []).map((s) => [s.level, s.n]),
  ) as Partial<Record<SemaforoLevel, number>>;

  const socios = lawyers.filter((m) => m.role === "admin");
  const abogados = lawyers.filter((m) => m.role === "abogado" || m.role === "admin");

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-xs text-[var(--muted)]">
            Desde
            <input
              type="date"
              className="h-9 rounded-md border border-[var(--line)] bg-white px-2 text-sm"
              value={from}
              onChange={(e) => setParam("from", e.target.value)}
            />
          </label>
          <label className="grid gap-1 text-xs text-[var(--muted)]">
            Hasta
            <input
              type="date"
              className="h-9 rounded-md border border-[var(--line)] bg-white px-2 text-sm"
              value={to}
              onChange={(e) => setParam("to", e.target.value)}
            />
          </label>
          <label className="grid gap-1 text-xs text-[var(--muted)]">
            Alcance
            <FormSelect
              value={alcance}
              onValueChange={(v) => setParam("alcance", v)}
              triggerClassName="h-9 min-w-[9rem]"
              options={[
                { value: "todos", label: "Todos" },
                { value: "mis", label: "Mis asuntos" },
              ]}
            />
          </label>
          <label className="grid gap-1 text-xs text-[var(--muted)]">
            Abogado / socio
            <FormSelect
              value={abogado}
              onValueChange={(v) => setParam("abogado", v)}
              placeholder="Todos"
              triggerClassName="h-9 min-w-[10rem]"
              options={abogados.map((m) => ({
                value: m.id,
                label:
                  m.role === "admin"
                    ? `${m.full_name} (socio)`
                    : m.full_name,
              }))}
            />
          </label>
          <label className="grid gap-1 text-xs text-[var(--muted)]">
            Tipo
            <FormSelect
              value={tipo}
              onValueChange={(v) => setParam("tipo", v)}
              placeholder="Todos"
              triggerClassName="h-9 min-w-[10rem]"
              options={MATTER_PROCEDURE_TYPES.map((t) => ({
                value: t.value,
                label: t.label,
              }))}
            />
          </label>
        </div>
        <Button asChild variant="secondary" size="sm">
          <a href={`/api/reportes/xlsx?${xlsxQs.toString()}`}>
            Exportar Excel (.xlsx)
          </a>
        </Button>
      </div>

      {/* A — Resumen ejecutivo */}
      <section className="grid gap-3">
        <SectionLabel>A · Resumen ejecutivo</SectionLabel>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Activos" value={r.activos} />
          <KpiCard
            label="Cerrados en periodo"
            value={r.cerrados_periodo}
            hint={`${r.abiertos_periodo} abiertos en el mismo periodo`}
          />
          <KpiCard
            label="% a tiempo"
            value={r.pct_a_tiempo != null ? `${r.pct_a_tiempo}%` : "—"}
            hint={`${r.cerrados_a_tiempo} de ${r.cerrados_con_plazo} con plazo`}
          />
          <KpiCard
            label="Riesgo inmediato"
            value={r.vencidos_activos + r.urgentes_activos}
            hint={`${r.vencidos_activos} vencidos · ${r.urgentes_activos} urgentes`}
          />
        </div>
      </section>

      {/* B — Evolución */}
      <section className="grid gap-3">
        <SectionLabel>B · Evolución</SectionLabel>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="surface rounded-md p-4">
            <h3 className="mb-3 text-sm font-medium text-[var(--wine-900)]">
              Aperturas y cierres mensuales
            </h3>
            {!snapshot.evolucion_mensual?.length ? (
              <p className="text-sm text-[var(--muted)]">Sin datos.</p>
            ) : (
              <ul className="grid gap-2">
                {snapshot.evolucion_mensual.map((m) => (
                  <li key={m.month} className="grid gap-1 text-xs">
                    <div className="flex justify-between text-[var(--muted)]">
                      <span className="tabular-nums">{m.month}</span>
                      <span>
                        +{m.abiertos} / −{m.cerrados}
                      </span>
                    </div>
                    <div className="flex h-2 overflow-hidden rounded bg-[var(--wine-50)]">
                      <span
                        className="bg-[var(--wine-700)]"
                        style={{
                          width: `${(m.abiertos / maxEvo) * 100}%`,
                        }}
                      />
                      <span
                        className="bg-[var(--gold-400)]"
                        style={{
                          width: `${(m.cerrados / maxEvo) * 100}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="surface rounded-md p-4">
            <h3 className="mb-3 text-sm font-medium text-[var(--wine-900)]">
              Distribución por estado
            </h3>
            <ul className="grid gap-2 text-sm">
              {(snapshot.por_estado ?? []).map((s) => (
                <li
                  key={s.status}
                  className="flex justify-between border-b border-[var(--line)] py-1.5"
                >
                  <span>{labelOf(MATTER_STATUSES, s.status) || s.status}</span>
                  <strong className="tabular-nums">{s.n}</strong>
                </li>
              ))}
            </ul>
          </div>
          <div className="surface rounded-md p-4 lg:col-span-2">
            <h3 className="mb-3 text-sm font-medium text-[var(--wine-900)]">
              Actuaciones lunes–viernes
            </h3>
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((dow) => {
                const n =
                  snapshot.actuaciones_lun_vie?.find((d) => d.dow === dow)?.n ??
                  0;
                return (
                  <div key={dow} className="grid gap-1 text-center">
                    <div className="flex h-24 items-end justify-center rounded bg-[var(--wine-50)] px-1">
                      <div
                        className="w-full rounded-t bg-[var(--wine-700)]"
                        style={{ height: `${(n / maxAct) * 100}%`, minHeight: n ? 4 : 0 }}
                        title={`${n}`}
                      />
                    </div>
                    <p className="text-xs text-[var(--muted)]">
                      {DOW_LABELS[dow]}
                    </p>
                    <p className="kpi-value text-sm font-semibold">{n}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* C — Riesgo */}
      <section className="grid gap-3">
        <SectionLabel>C · Riesgo (días hábiles restantes)</SectionLabel>
        <p className="text-sm text-[var(--muted)]">
          Umbrales: urgente ≤{snapshot.thresholds.urgente_max} háb. · atención ≤
          {snapshot.thresholds.atencion_max} háb. · en tiempo &gt;
          {snapshot.thresholds.atencion_max}.
        </p>
        <SemaforoLegend
          counts={semCounts}
          onToggle={(level) => {
            const qs = new URLSearchParams();
            qs.set("alcance", alcance);
            if (level) qs.set("semaforo", level);
            router.push(`/asuntos?${qs.toString()}`);
          }}
        />
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {(
            ["vencido", "urgente", "atencion", "en_tiempo", "sin_fecha"] as SemaforoLevel[]
          ).map((level) => (
            <li key={level} className="surface rounded-md p-3">
              <p className={semaforoMeta(level).className}>
                {semaforoMeta(level).shortLabel}
              </p>
              <p className="kpi-value mt-2 text-2xl font-semibold text-[var(--wine-900)]">
                {semCounts[level] ?? 0}
              </p>
              <Link
                href={`/asuntos?alcance=${alcance}&semaforo=${level}`}
                className="mt-1 inline-block text-xs text-[var(--gold-500)] hover:underline"
              >
                Ver en asuntos
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* D — Eficiencia */}
      <section className="grid gap-3">
        <SectionLabel>D · Eficiencia por tipo</SectionLabel>
        <div className="surface overflow-x-auto rounded-md">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--line)] bg-[var(--wine-50)] text-xs uppercase tracking-wide text-[var(--muted)]">
              <tr>
                <th className="px-3 py-2">Tipo</th>
                <th className="px-3 py-2">Activos</th>
                <th className="px-3 py-2">Antigüedad media</th>
                <th className="px-3 py-2">% a tiempo</th>
              </tr>
            </thead>
            <tbody>
              {(snapshot.eficiencia_por_tipo ?? []).map((t) => (
                <tr
                  key={t.matter_type}
                  className="border-b border-[var(--line)] last:border-0"
                >
                  <td className="px-3 py-2">
                    {labelOf(MATTER_PROCEDURE_TYPES, t.matter_type) ||
                      t.matter_type}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{t.activos}</td>
                  <td className="px-3 py-2 tabular-nums">
                    {t.avg_age_business_days != null
                      ? `${t.avg_age_business_days} háb.`
                      : "—"}
                  </td>
                  <td className="px-3 py-2 tabular-nums">
                    {t.pct_a_tiempo != null ? `${t.pct_a_tiempo}%` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* E — Calidad */}
      <section className="grid gap-3">
        <SectionLabel>E · Calidad</SectionLabel>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="Tasa de cierre"
            value={
              snapshot.calidad?.tasa_cierre != null
                ? `${snapshot.calidad.tasa_cierre}%`
                : "—"
            }
          />
          <KpiCard
            label="Tasa de vencimiento"
            value={
              snapshot.calidad?.tasa_vencimiento != null
                ? `${snapshot.calidad.tasa_vencimiento}%`
                : "—"
            }
            hint="Activos con plazo ya vencido"
          />
          <KpiCard
            label="Reaperturas"
            value={snapshot.calidad?.reaperturas ?? 0}
            hint="Tabla matter_reopens en el periodo"
          />
          <KpiCard
            label="Antigüedad media"
            value={
              snapshot.calidad?.avg_age_activos != null
                ? `${snapshot.calidad.avg_age_activos} háb.`
                : "—"
            }
          />
        </div>
        {socios.length ? (
          <p className="text-xs text-[var(--muted)]">
            Socios (rol admin): {socios.map((s) => s.full_name).join(", ")}.
          </p>
        ) : null}
      </section>
    </div>
  );
}
