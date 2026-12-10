import { semaforoFromRpc } from "@/lib/semaforo";
import { cn } from "@/lib/utils";

export function SemaforoPill({
  level,
  days,
  className,
  showDays = true,
}: {
  level: string | null | undefined;
  days?: number | null;
  className?: string;
  showDays?: boolean;
}) {
  const s = semaforoFromRpc(level, days);
  return (
    <span className={cn(s.className, "tabular-nums", className)} title={s.label}>
      {showDays ? s.label : s.level.replace("_", " ")}
    </span>
  );
}

export function semaforoTopClass(level: string | null | undefined): string {
  const key = (level || "sin_fecha").replace(/-/g, "_");
  return `semaforo-top-${key}`;
}
