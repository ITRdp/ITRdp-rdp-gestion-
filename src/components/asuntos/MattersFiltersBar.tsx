"use client";

import { FormSelect } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  MATTER_AREAS,
  MATTER_PRIORITIES,
  MATTER_PROCEDURE_TYPES,
  MATTER_STATUSES,
} from "@/lib/catalogs";

export type MattersFilterState = {
  estado: string;
  tipo: string;
  area: string;
  prioridad: string;
  cliente: string;
  abogado: string;
  rol: string;
  desde: string;
  hasta: string;
  q: string;
};

export function MattersFiltersBar({
  value,
  onChange,
  onClear,
  lawyers,
  clients,
}: {
  value: MattersFilterState;
  onChange: (key: keyof MattersFilterState, v: string) => void;
  onClear: () => void;
  lawyers: { id: string; full_name: string }[];
  clients: { id: string; name: string }[];
}) {
  const hasFilters = Object.values(value).some(Boolean);

  return (
    <div className="flex flex-wrap items-end gap-3">
      <FilterSelect
        label="Tipo"
        value={value.tipo}
        onChange={(v) => onChange("tipo", v)}
        options={MATTER_PROCEDURE_TYPES.map((s) => ({
          value: s.value,
          label: s.label,
        }))}
      />
      <FilterSelect
        label="Estado"
        value={value.estado}
        onChange={(v) => onChange("estado", v)}
        options={MATTER_STATUSES.map((s) => ({
          value: s.value,
          label: s.label,
        }))}
      />
      <FilterSelect
        label="Área"
        value={value.area}
        onChange={(v) => onChange("area", v)}
        options={MATTER_AREAS.map((s) => ({ value: s.value, label: s.label }))}
      />
      <FilterSelect
        label="Prioridad"
        value={value.prioridad}
        onChange={(v) => onChange("prioridad", v)}
        options={MATTER_PRIORITIES.map((s) => ({
          value: s.value,
          label: s.label,
        }))}
      />
      <FilterSelect
        label="Rol en asunto"
        value={value.rol}
        onChange={(v) => onChange("rol", v)}
        options={[
          { value: "responsable", label: "Responsable" },
          { value: "apoyo", label: "Apoyo" },
          { value: "ambos", label: "Ambos" },
        ]}
      />
      <FilterSelect
        label="Abogado"
        value={value.abogado}
        onChange={(v) => onChange("abogado", v)}
        options={lawyers.map((m) => ({ value: m.id, label: m.full_name }))}
      />
      <FilterSelect
        label="Cliente"
        value={value.cliente}
        onChange={(v) => onChange("cliente", v)}
        options={clients.map((c) => ({ value: c.id, label: c.name }))}
      />
      <label className="grid gap-1 text-xs text-[var(--muted)]">
        Desde
        <input
          type="date"
          className="h-9 rounded-md border border-[var(--line)] bg-white px-2 text-sm"
          value={value.desde}
          onChange={(e) => onChange("desde", e.target.value)}
        />
      </label>
      <label className="grid gap-1 text-xs text-[var(--muted)]">
        Hasta
        <input
          type="date"
          className="h-9 rounded-md border border-[var(--line)] bg-white px-2 text-sm"
          value={value.hasta}
          onChange={(e) => onChange("hasta", e.target.value)}
        />
      </label>
      <label className="grid gap-1 text-xs text-[var(--muted)]">
        Buscar
        <input
          className="h-9 rounded-md border border-[var(--line)] bg-white px-3 text-sm"
          placeholder="Título o código…"
          defaultValue={value.q}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              onChange("q", (e.target as HTMLInputElement).value);
            }
          }}
        />
      </label>
      {hasFilters ? (
        <Button type="button" variant="ghost" size="sm" onClick={onClear}>
          Limpiar
        </Button>
      ) : null}
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="grid gap-1 text-xs text-[var(--muted)]">
      {label}
      <FormSelect
        value={value}
        onValueChange={onChange}
        placeholder="Todos"
        triggerClassName="h-9 min-w-[8rem]"
        options={options}
      />
    </label>
  );
}
