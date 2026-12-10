import { MATTER_STATUSES, labelOf } from "@/lib/catalogs";
import { cn } from "@/lib/utils";

const STATUS_CLASS: Record<string, string> = {
  abierto: "bg-[color-mix(in_srgb,var(--success)_12%,white)] text-[var(--success)] border-[color-mix(in_srgb,var(--success)_35%,transparent)]",
  en_pausa: "bg-[var(--gold-50)] text-[var(--gold-500)] border-[color-mix(in_srgb,var(--gold-400)_40%,transparent)]",
  cerrado: "bg-[var(--wine-50)] text-[var(--wine-700)] border-[color-mix(in_srgb,var(--wine-900)_20%,transparent)]",
  archivado: "bg-[var(--surface)] text-[var(--muted)] border-[var(--line)]",
};

export function StatusChip({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium capitalize",
        STATUS_CLASS[status] ?? "badge",
        className,
      )}
    >
      {labelOf(MATTER_STATUSES, status) || status}
    </span>
  );
}
