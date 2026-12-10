"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useTransition } from "react";
import { updateMatterStageStatusAction } from "@/app/actions/matters";
import { EmptyState } from "@/components/EmptyState";
import { SemaforoLegend } from "@/components/asuntos/SemaforoLegend";
import { SemaforoPill, semaforoTopClass } from "@/components/asuntos/SemaforoPill";
import { StatusChip } from "@/components/asuntos/StatusChip";
import { TypeBadge } from "@/components/asuntos/TypeBadge";
import {
  MattersFiltersBar,
  type MattersFilterState,
} from "@/components/asuntos/MattersFiltersBar";
import { FormSelect } from "@/components/ui/select";
import { MATTER_PRIORITIES, labelOf, stagesForType } from "@/lib/catalogs";
import { formatDate } from "@/lib/format";
import { formatCOP } from "@/lib/money";
import {
  parseMattersScope,
  parseMattersView,
  writeMattersScopePref,
  writeMattersViewPref,
  type MattersScope,
  type MattersViewMode,
} from "@/lib/matters-view-pref";
import type { SemaforoLevel } from "@/lib/semaforo-config";
import type { MatterBoardRow, MatterStage } from "@/lib/types";

export type MatterRow = MatterBoardRow;

const VIEW_OPTIONS: { value: MattersViewMode; label: string }[] = [
  { value: "fichas", label: "Fichas" },
  { value: "tabla", label: "Tabla" },
  { value: "kanban", label: "Tablero" },
];

export function MattersBoard({
  matters,
  lawyers,
  clients,
  totalLabel,
}: {
  matters: MatterBoardRow[];
  lawyers: { id: string; full_name: string }[];
  clients: { id: string; name: string }[];
  totalLabel: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  const view = parseMattersView(params.get("vista"));
  const scope = parseMattersScope(params.get("alcance"));

  useEffect(() => {
    writeMattersViewPref(view);
    writeMattersScopePref(scope);
  }, [view, scope]);

  const filters: MattersFilterState = useMemo(
    () => ({
      estado: params.get("estado") ?? "",
      tipo: params.get("tipo") ?? "",
      area: params.get("area") ?? "",
      prioridad: params.get("prioridad") ?? "",
      cliente: params.get("cliente") ?? "",
      abogado: params.get("abogado") ?? "",
      rol: params.get("rol") ?? "",
      desde: params.get("desde") ?? "",
      hasta: params.get("hasta") ?? "",
      q: params.get("q") ?? "",
    }),
    [params],
  );

  const semaforo = params.get("semaforo");

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (!value) next.delete(key);
    else next.set(key, value);
    router.push(`/asuntos?${next.toString()}`);
  }

  function setView(v: MattersViewMode) {
    writeMattersViewPref(v);
    setParam("vista", v);
  }

  function setScope(s: MattersScope) {
    writeMattersScopePref(s);
    setParam("alcance", s);
  }

  const filtered = useMemo(() => {
    return matters.filter((m) => {
      if (filters.estado && m.status !== filters.estado) return false;
      if (filters.tipo && m.matter_type !== filters.tipo) return false;
      if (filters.area && m.area !== filters.area) return false;
      if (filters.prioridad && m.priority !== filters.prioridad) return false;
      if (filters.cliente && m.client_id !== filters.cliente) return false;
      if (filters.abogado) {
        const isResp = m.responsible_lawyer_id === filters.abogado;
        if (!isResp && filters.rol !== "apoyo") {
          /* lawyer filter without team join on client — RPC already applied when abogado set server-side; keep client soft filter */
          if (m.responsible_lawyer_id !== filters.abogado) return false;
        }
      }
      if (filters.desde && (m.opened_at ?? "") < filters.desde) return false;
      if (filters.hasta && (m.opened_at ?? "") > filters.hasta) return false;
      if (filters.q) {
        const q = filters.q.toLowerCase();
        if (
          !m.title.toLowerCase().includes(q) &&
          !m.code.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      if (semaforo && m.semaforo_level !== semaforo) return false;
      return true;
    });
  }, [matters, filters, semaforo]);

  const counts = useMemo(() => {
    const c: Partial<Record<SemaforoLevel, number>> = {};
    for (const m of matters) {
      const k = (m.semaforo_level || "sin_fecha") as SemaforoLevel;
      c[k] = (c[k] ?? 0) + 1;
    }
    return c;
  }, [matters]);

  const stageColumns = useMemo(() => {
    const keys = new Map<string, { value: string; label: string }>();
    for (const m of filtered) {
      for (const s of stagesForType(m.matter_type)) {
        keys.set(s.value, s);
      }
    }
    return [...keys.values()];
  }, [filtered]);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl text-[var(--wine-900)]">
            {scope === "mis" ? "Mis asuntos" : "Todos los asuntos"}
          </h2>
          <span className="badge badge-gold tabular-nums">{totalLabel}</span>
          <div className="ml-1 flex rounded-md border border-[var(--line)] p-0.5">
            <button
              type="button"
              className={`rounded px-3 py-1.5 text-sm ${
                scope === "mis"
                  ? "bg-[var(--wine-900)] text-white"
                  : "text-[var(--muted)]"
              }`}
              onClick={() => setScope("mis")}
            >
              Mis asuntos
            </button>
            <button
              type="button"
              className={`rounded px-3 py-1.5 text-sm ${
                scope === "todos"
                  ? "bg-[var(--wine-900)] text-white"
                  : "text-[var(--muted)]"
              }`}
              onClick={() => setScope("todos")}
            >
              Todos
            </button>
          </div>
        </div>
        <div className="flex rounded-md border border-[var(--line)] p-0.5">
          {VIEW_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`rounded px-3 py-1.5 text-sm ${
                view === opt.value
                  ? "bg-[var(--wine-900)] text-white"
                  : "text-[var(--muted)]"
              }`}
              onClick={() => setView(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <SemaforoLegend
        active={semaforo}
        counts={counts}
        onToggle={(level) => setParam("semaforo", level ?? "")}
      />

      <MattersFiltersBar
        value={filters}
        lawyers={lawyers}
        clients={clients}
        onChange={(key, v) => setParam(key, v)}
        onClear={() => {
          const next = new URLSearchParams();
          if (params.get("vista")) next.set("vista", params.get("vista")!);
          if (params.get("alcance")) next.set("alcance", params.get("alcance")!);
          router.push(`/asuntos?${next.toString()}`);
        }}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title="Sin asuntos con estos filtros"
          description="Ajusta el alcance, el semáforo o los filtros, o crea un asunto nuevo."
        />
      ) : view === "kanban" ? (
        <KanbanView
          matters={filtered}
          stages={stageColumns}
          pending={pending}
          onMove={(id, stage) => {
            startTransition(async () => {
              await updateMatterStageStatusAction(id, { stage });
              router.refresh();
            });
          }}
        />
      ) : view === "fichas" ? (
        <FichasView matters={filtered} />
      ) : (
        <TablaView matters={filtered} />
      )}
    </div>
  );
}

function FichasView({ matters }: { matters: MatterBoardRow[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {matters.map((m) => (
        <li
          key={m.id}
          className={`surface rounded-md p-4 ${semaforoTopClass(m.semaforo_level)}`}
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <Link
              href={`/asuntos/${m.id}`}
              className="matter-code text-sm font-semibold text-[var(--wine-900)] hover:underline"
            >
              {m.code}
            </Link>
            <SemaforoPill level={m.semaforo_level} days={m.days_remaining} />
          </div>
          <p className="mt-2 font-medium text-[var(--ink)]">
            <Link href={`/asuntos/${m.id}`} className="hover:underline">
              {m.title}
            </Link>
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">{m.client_name}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <TypeBadge matterType={m.matter_type} />
            <StatusChip status={m.status} />
            <span className="badge">
              {labelOf(stagesForType(m.matter_type), m.stage)}
            </span>
          </div>
          <dl className="mt-3 grid gap-1 text-xs text-[var(--muted)]">
            <div className="flex justify-between gap-2">
              <dt>Responsable</dt>
              <dd className="text-[var(--ink)]">{m.responsible_name}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Despacho / Entidad</dt>
              <dd className="text-right text-[var(--ink)]">
                {m.court_name || "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Apertura</dt>
              <dd className="tabular-nums">{formatDate(m.opened_at)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Vencimiento</dt>
              <dd className="tabular-nums">
                {formatDate(m.procedural_deadline)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Antigüedad</dt>
              <dd className="tabular-nums">
                {m.age_business_days != null
                  ? `${m.age_business_days} háb.`
                  : "—"}
              </dd>
            </div>
          </dl>
        </li>
      ))}
    </ul>
  );
}

function TablaView({ matters }: { matters: MatterBoardRow[] }) {
  return (
    <>
      <ul className="grid gap-3 md:hidden">
        {matters.map((m) => (
          <li
            key={m.id}
            className={`surface rounded-md p-4 ${semaforoTopClass(m.semaforo_level)}`}
          >
            <div className="flex justify-between gap-2">
              <Link
                href={`/asuntos/${m.id}`}
                className="matter-code text-sm font-semibold text-[var(--wine-900)] hover:underline"
              >
                {m.code}
              </Link>
              <SemaforoPill level={m.semaforo_level} days={m.days_remaining} />
            </div>
            <p className="mt-1 font-medium">
              <Link href={`/asuntos/${m.id}`} className="hover:underline">
                {m.title}
              </Link>
            </p>
            <p className="mt-1 text-sm text-[var(--muted)]">{m.client_name}</p>
            <div className="mt-2 flex flex-wrap gap-1">
              <TypeBadge matterType={m.matter_type} />
              <StatusChip status={m.status} />
            </div>
          </li>
        ))}
      </ul>
      <div className="surface hidden overflow-x-auto rounded-md md:block">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-[var(--line)] bg-[var(--wine-50)] text-xs uppercase tracking-wide text-[var(--muted)]">
            <tr>
              <th className="px-3 py-2 font-semibold">Código</th>
              <th className="px-3 py-2 font-semibold">Asunto</th>
              <th className="px-3 py-2 font-semibold">Cliente</th>
              <th className="px-3 py-2 font-semibold">Tipo</th>
              <th className="px-3 py-2 font-semibold">Estado</th>
              <th className="px-3 py-2 font-semibold">Semáforo</th>
              <th className="px-3 py-2 font-semibold">Responsable</th>
              <th className="px-3 py-2 font-semibold">Despacho / Entidad</th>
              <th className="px-3 py-2 font-semibold">Venc.</th>
              <th className="px-3 py-2 font-semibold">Antig.</th>
              <th className="px-3 py-2 font-semibold">Cuantía</th>
            </tr>
          </thead>
          <tbody>
            {matters.map((m) => (
              <tr
                key={m.id}
                className={`border-b border-[var(--line)] last:border-0 hover:bg-[var(--gold-50)]/40 ${semaforoTopClass(m.semaforo_level)}`}
              >
                <td className="matter-code whitespace-nowrap px-3 py-2 font-medium text-[var(--wine-900)]">
                  <Link href={`/asuntos/${m.id}`} className="hover:underline">
                    {m.code}
                  </Link>
                </td>
                <td className="px-3 py-2">
                  <Link href={`/asuntos/${m.id}`} className="hover:underline">
                    {m.title}
                  </Link>
                </td>
                <td className="px-3 py-2 text-[var(--muted)]">
                  {m.client_name}
                </td>
                <td className="px-3 py-2">
                  <TypeBadge matterType={m.matter_type} />
                </td>
                <td className="px-3 py-2">
                  <StatusChip status={m.status} />
                </td>
                <td className="px-3 py-2">
                  <SemaforoPill
                    level={m.semaforo_level}
                    days={m.days_remaining}
                  />
                </td>
                <td className="px-3 py-2">{m.responsible_name}</td>
                <td className="px-3 py-2 text-[var(--muted)]">
                  {m.court_name || "—"}
                </td>
                <td className="px-3 py-2 tabular-nums">
                  {formatDate(m.procedural_deadline)}
                </td>
                <td className="px-3 py-2 tabular-nums">
                  {m.age_business_days != null
                    ? `${m.age_business_days} háb.`
                    : "—"}
                </td>
                <td className="money px-3 py-2">
                  {formatCOP(m.amount_cop)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function KanbanView({
  matters,
  stages,
  pending,
  onMove,
}: {
  matters: MatterBoardRow[];
  stages: { value: string; label: string }[];
  pending: boolean;
  onMove: (id: string, stage: MatterStage) => void;
}) {
  return (
    <div className="grid gap-3 overflow-x-auto pb-2 md:grid-cols-3 xl:grid-cols-4">
      {stages.map((stage) => {
        const col = matters.filter((m) => m.stage === stage.value);
        if (!col.length) return null;
        return (
          <div
            key={stage.value}
            className="min-w-[220px] rounded-md border border-[var(--line)] bg-[color-mix(in_srgb,var(--surface)_80%,white)] p-2"
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                {stage.label}
              </p>
              <span className="text-xs text-[var(--gold-500)]">{col.length}</span>
            </div>
            <ul className="grid gap-2">
              {col.map((m) => (
                <li
                  key={m.id}
                  className={`surface rounded-md p-3 text-sm ${semaforoTopClass(m.semaforo_level)}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/asuntos/${m.id}`}
                      className="font-medium text-[var(--wine-900)] hover:underline"
                    >
                      {m.code}
                    </Link>
                    <SemaforoPill
                      level={m.semaforo_level}
                      days={m.days_remaining}
                    />
                  </div>
                  <p className="mt-1 line-clamp-2 text-[var(--ink)]">{m.title}</p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {m.client_name}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    <StatusChip status={m.status} />
                    <span className="badge badge-gold capitalize">
                      {labelOf(MATTER_PRIORITIES, m.priority)}
                    </span>
                    <TypeBadge matterType={m.matter_type} />
                  </div>
                  <FormSelect
                    triggerClassName="mt-2 h-8 text-xs"
                    disabled={pending}
                    value=""
                    placeholder="Cambiar etapa…"
                    options={stagesForType(m.matter_type)
                      .filter((s) => s.value !== m.stage)
                      .map((s) => ({ value: s.value, label: s.label }))}
                    onValueChange={(nextRaw) => {
                      const next = nextRaw as MatterStage;
                      if (!next || next === m.stage) return;
                      const label = labelOf(stagesForType(m.matter_type), next);
                      if (
                        !window.confirm(
                          `¿Mover el asunto a la etapa «${label}»?`,
                        )
                      ) {
                        return;
                      }
                      onMove(m.id, next);
                    }}
                  />
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/** @deprecated kept for type re-exports */
export type { MatterBoardRow };
