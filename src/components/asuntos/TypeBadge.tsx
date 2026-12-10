import { MATTER_PROCEDURE_TYPES, labelOf } from "@/lib/catalogs";
import { cn } from "@/lib/utils";

export function TypeBadge({
  matterType,
  className,
}: {
  matterType: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm border border-[color-mix(in_srgb,var(--wine-900)_18%,transparent)] bg-[var(--wine-50)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--wine-700)]",
        className,
      )}
    >
      {labelOf(MATTER_PROCEDURE_TYPES, matterType) || matterType}
    </span>
  );
}
