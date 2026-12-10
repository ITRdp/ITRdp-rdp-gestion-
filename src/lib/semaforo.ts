import { businessDaysUntil } from "@/lib/business-days";
import {
  levelFromDays,
  semaforoMeta,
  type SemaforoLevel,
} from "@/lib/semaforo-config";

export type { SemaforoLevel };
export type SemaforoResult = {
  level: SemaforoLevel;
  label: string;
  days: number | null;
  className: string;
};

/**
 * Semáforo por días hábiles restantes hasta procedural_deadline.
 * Umbrales: ver semaforo-config.ts (único lugar TS).
 */
export function semaforoForDeadline(
  deadlineISO: string | null | undefined,
  todayISO: string,
  holidays: Set<string>,
): SemaforoResult {
  if (!deadlineISO) {
    const meta = semaforoMeta("sin_fecha");
    return {
      level: "sin_fecha",
      label: "Sin fecha",
      days: null,
      className: meta.className,
    };
  }
  const days = businessDaysUntil(deadlineISO, todayISO, holidays);
  const level = levelFromDays(days);
  const meta = semaforoMeta(level);
  let label: string;
  if (level === "vencido") {
    label = `Vencido (${Math.abs(days)} háb.)`;
  } else if (days === 0) {
    label = "Vence hoy";
  } else {
    label = `${days} háb. rest.`;
  }
  return {
    level,
    label,
    days,
    className: meta.className,
  };
}

export function semaforoFromRpc(
  level: string | null | undefined,
  days: number | null | undefined,
): SemaforoResult {
  const lvl = (level as SemaforoLevel) || levelFromDays(days);
  const meta = semaforoMeta(lvl);
  let label: string;
  if (lvl === "sin_fecha" || days == null) label = "Sin fecha";
  else if (lvl === "vencido") label = `Vencido (${Math.abs(days)} háb.)`;
  else if (days === 0) label = "Vence hoy";
  else label = `${days} háb. rest.`;
  return { level: lvl, label, days: days ?? null, className: meta.className };
}
