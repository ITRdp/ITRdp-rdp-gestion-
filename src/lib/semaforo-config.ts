/**
 * Configuración central del semáforo (días hábiles restantes).
 * ESPEJO de public.semaforo_urgente_max() / semaforo_atencion_max() en
 * supabase/migrations/20261123200000_matter_reopens_reportes.sql
 *
 * - Vencido: days < 0
 * - Urgente: 0 … URGENTE_MAX (incl.)
 * - Atención: URGENTE_MAX+1 … ATENCION_MAX (incl.)
 * - En tiempo: > ATENCION_MAX
 * - Sin fecha: deadline null
 */
export const SEMAFORO_URGENTE_MAX = 2;
export const SEMAFORO_ATENCION_MAX = 5;

export type SemaforoLevel =
  | "vencido"
  | "urgente"
  | "atencion"
  | "en_tiempo"
  | "sin_fecha";

export const SEMAFORO_LEVELS: {
  value: SemaforoLevel;
  label: string;
  shortLabel: string;
  className: string;
  borderClass: string;
}[] = [
  {
    value: "vencido",
    label: "Vencido",
    shortLabel: "Vencido",
    className: "badge badge-semaforo-vencido",
    borderClass: "border-t-[3px] border-t-[var(--danger)]",
  },
  {
    value: "urgente",
    label: `Urgente (≤${SEMAFORO_URGENTE_MAX} háb.)`,
    shortLabel: "Urgente",
    className: "badge badge-semaforo-urgente",
    borderClass: "border-t-[3px] border-t-[#c45c26]",
  },
  {
    value: "atencion",
    label: `Atención (${SEMAFORO_URGENTE_MAX + 1}–${SEMAFORO_ATENCION_MAX} háb.)`,
    shortLabel: "Atención",
    className: "badge badge-semaforo-atencion",
    borderClass: "border-t-[3px] border-t-[#b8860b]",
  },
  {
    value: "en_tiempo",
    label: `En tiempo (>${SEMAFORO_ATENCION_MAX} háb.)`,
    shortLabel: "En tiempo",
    className: "badge badge-semaforo-en-tiempo",
    borderClass: "border-t-[3px] border-t-[var(--success)]",
  },
  {
    value: "sin_fecha",
    label: "Sin fecha",
    shortLabel: "Sin fecha",
    className: "badge",
    borderClass: "border-t-[3px] border-t-[var(--line)]",
  },
];

export function semaforoMeta(level: SemaforoLevel | string | null | undefined) {
  return (
    SEMAFORO_LEVELS.find((l) => l.value === level) ??
    SEMAFORO_LEVELS.find((l) => l.value === "sin_fecha")!
  );
}

export function levelFromDays(days: number | null | undefined): SemaforoLevel {
  if (days == null || Number.isNaN(days)) return "sin_fecha";
  if (days < 0) return "vencido";
  if (days <= SEMAFORO_URGENTE_MAX) return "urgente";
  if (days <= SEMAFORO_ATENCION_MAX) return "atencion";
  return "en_tiempo";
}
