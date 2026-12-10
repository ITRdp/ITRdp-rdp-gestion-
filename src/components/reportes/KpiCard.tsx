import { cn } from "@/lib/utils";

export function KpiCard({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: string | number;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={cn("surface rounded-md p-4", className)}>
      <p className="hint">{label}</p>
      <p className="kpi-value mt-1 text-3xl font-semibold text-[var(--wine-900)]">
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-[var(--muted)]">{hint}</p> : null}
    </div>
  );
}
