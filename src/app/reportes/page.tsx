import { Suspense } from "react";
import { AppShellHost as AppShell } from "@/components/AppShellHost";
import { EmptyState } from "@/components/EmptyState";
import { ReportesDashboard } from "@/components/reportes/ReportesDashboard";
import { requireMember } from "@/lib/auth";
import type { ReportesSnapshot } from "@/lib/reportes-types";
import { createClient } from "@/lib/supabase/server";

export default async function ReportesPage({
  searchParams,
}: {
  searchParams: Promise<{
    from?: string;
    to?: string;
    alcance?: string;
    abogado?: string;
    tipo?: string;
  }>;
}) {
  const member = await requireMember();
  const params = await searchParams;
  const supabase = await createClient();

  const scope = params.alcance === "mis" ? "mis" : "todos";

  const [{ data: snapshot, error }, { data: members }] = await Promise.all([
    supabase.rpc("rpc_reportes_snapshot", {
      p_from: params.from || null,
      p_to: params.to || null,
      p_scope: scope,
      p_lawyer_id: params.abogado || null,
      p_matter_type: params.tipo || null,
    }),
    supabase
      .from("members")
      .select("id, full_name, role")
      .eq("enabled", true)
      .order("full_name"),
  ]);

  return (
    <AppShell member={member}>
      <header className="mb-6">
        <h1 className="font-display text-3xl text-[var(--wine-900)] sm:text-4xl">
          Reportes
        </h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Indicadores en días hábiles Colombia · exportable a Excel.
        </p>
      </header>

      {error || !snapshot ? (
        <EmptyState
          title="No se pudieron cargar los indicadores"
          description={
            error?.message?.includes("rpc_reportes_snapshot") ||
            error?.message?.includes("Could not find")
              ? "Aplica la migración 20261123200000_matter_reopens_reportes.sql en Supabase y recarga."
              : (error?.message ?? "Error desconocido")
          }
        />
      ) : (
        <Suspense fallback={<div className="skeleton h-64 w-full" />}>
          <ReportesDashboard
            snapshot={snapshot as ReportesSnapshot}
            lawyers={(members ?? []) as {
              id: string;
              full_name: string;
              role: string;
            }[]}
          />
        </Suspense>
      )}
    </AppShell>
  );
}
