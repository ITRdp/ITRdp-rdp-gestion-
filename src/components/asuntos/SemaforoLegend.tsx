"use client";

import { SEMAFORO_LEVELS, type SemaforoLevel } from "@/lib/semaforo-config";
import { cn } from "@/lib/utils";

export function SemaforoLegend({
  active,
  counts,
  onToggle,
}: {
  active?: string | null;
  counts?: Partial<Record<SemaforoLevel, number>>;
  onToggle: (level: SemaforoLevel | null) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Leyenda semáforo">
      <span className="mr-1 text-xs text-[var(--muted)]">Semáforo:</span>
      {SEMAFORO_LEVELS.map((l) => {
        const isActive = active === l.value;
        const n = counts?.[l.value];
        return (
          <button
            key={l.value}
            type="button"
            className={cn(
              l.className,
              "cursor-pointer transition-opacity",
              active && !isActive ? "opacity-40" : "opacity-100",
              isActive ? "ring-2 ring-[var(--gold-400)] ring-offset-1" : "",
            )}
            onClick={() => onToggle(isActive ? null : l.value)}
            aria-pressed={isActive}
          >
            {l.shortLabel}
            {typeof n === "number" ? ` · ${n}` : ""}
          </button>
        );
      })}
    </div>
  );
}
