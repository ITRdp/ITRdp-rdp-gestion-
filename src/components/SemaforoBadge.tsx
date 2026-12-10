import { semaforoForDeadline, semaforoFromRpc } from "@/lib/semaforo";

/** Legacy: calcula en cliente con festivos. Preferir props level/days desde RPC. */
export function SemaforoBadge({
  deadline,
  today,
  holidays,
  prefix,
  level,
  days,
}: {
  deadline?: string | null;
  today?: string;
  holidays?: Set<string>;
  prefix?: string;
  level?: string | null;
  days?: number | null;
}) {
  const s =
    level != null || days != null
      ? semaforoFromRpc(level, days)
      : semaforoForDeadline(deadline, today ?? "", holidays ?? new Set());
  return (
    <span className={s.className} title={deadline ?? undefined}>
      {prefix ? `${prefix} ` : ""}
      {s.label}
    </span>
  );
}
