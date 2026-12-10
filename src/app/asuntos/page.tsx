import { Suspense } from "react";
import { AppShellHost as AppShell } from "@/components/AppShellHost";
import { MattersBoard } from "@/components/MattersBoard";
import { MattersPrefsHydrator } from "@/components/asuntos/MattersPrefsHydrator";
import { NewMatterDrawer } from "@/components/NewMatterDrawer";
import { canManageClientsMatters, requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Client, MatterBoardRow, Member } from "@/lib/types";

export default async function AsuntosPage({
  searchParams,
}: {
  searchParams: Promise<{
    vista?: string;
    alcance?: string;
    estado?: string;
    tipo?: string;
    area?: string;
    prioridad?: string;
    q?: string;
    cliente?: string;
    abogado?: string;
    rol?: string;
    desde?: string;
    hasta?: string;
    semaforo?: string;
  }>;
}) {
  const member = await requireMember();
  const canWrite = canManageClientsMatters(member);
  const params = await searchParams;
  const supabase = await createClient();

  const scope = params.alcance === "todos" ? "todos" : "mis";

  const { data: boardRows, error: boardError } = await supabase.rpc(
    "rpc_matters_board",
    {
      p_scope: scope,
      p_semaforo: params.semaforo || null,
      p_matter_type: params.tipo || null,
      p_status: params.estado || null,
      p_client_id: params.cliente || null,
      p_lawyer_id: params.abogado || null,
      p_team_role: params.rol || null,
      p_date_from: params.desde || null,
      p_date_to: params.hasta || null,
      p_q: params.q || null,
    },
  );

  // Fallback si la RPC aún no está aplicada en el proyecto Supabase
  let rows: MatterBoardRow[] = (boardRows as MatterBoardRow[] | null) ?? [];
  if (boardError) {
    console.error("rpc_matters_board:", boardError.message);
    rows = await fallbackMatters(supabase, member.id, scope);
  }

  if (params.area) {
    rows = rows.filter((m) => m.area === params.area);
  }
  if (params.prioridad) {
    rows = rows.filter((m) => m.priority === params.prioridad);
  }

  const [{ data: members }, { data: clients }, { data: courts }] =
    await Promise.all([
      supabase.from("members").select("*").eq("enabled", true).order("full_name"),
      supabase
        .from("clients")
        .select("id, name, document_number, document_dv")
        .is("deleted_at", null)
        .order("name"),
      supabase
        .from("matters")
        .select("court_name")
        .not("court_name", "is", null)
        .is("deleted_at", null)
        .limit(200),
    ]);

  const courtSuggestions = [
    ...new Set(
      (courts ?? [])
        .map((c) => (c.court_name as string | null)?.trim())
        .filter((x): x is string => Boolean(x)),
    ),
  ];

  const totalLabel = `${rows.length} asunto${rows.length === 1 ? "" : "s"}`;

  return (
    <AppShell member={member}>
      <header className="fade-in mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display mt-1 text-3xl text-[var(--wine-900)] sm:text-4xl">
            Asuntos
          </h1>
          <p className="mt-2 max-w-2xl text-[var(--muted)]">
            Fichas, tabla o tablero con semáforo por días hábiles restantes hasta
            el vencimiento procesal.
          </p>
        </div>
        {canWrite ? (
          <NewMatterDrawer
            clients={(clients ?? []) as Pick<
              Client,
              "id" | "name" | "document_number" | "document_dv"
            >[]}
            members={(members ?? []) as Member[]}
            currentMemberId={member.id}
            courtSuggestions={courtSuggestions}
          />
        ) : (
          <p className="text-xs text-[var(--muted)]">
            Solo abogados/admin crean asuntos.
          </p>
        )}
      </header>

      <Suspense fallback={<div className="skeleton h-40 w-full" />}>
        <MattersPrefsHydrator />
        <MattersBoard
          matters={rows}
          lawyers={(members ?? []).map((m) => ({
            id: m.id as string,
            full_name: m.full_name as string,
          }))}
          clients={(clients ?? []).map((c) => ({
            id: c.id as string,
            name: c.name as string,
          }))}
          totalLabel={totalLabel}
        />
      </Suspense>
    </AppShell>
  );
}

async function fallbackMatters(
  supabase: Awaited<ReturnType<typeof createClient>>,
  memberId: string,
  scope: string,
): Promise<MatterBoardRow[]> {
  const { data: matters } = await supabase
    .from("matters")
    .select(
      `
      id, code, title, status, stage, matter_type, priority, area,
      procedural_deadline, amount_cop, opened_at, closed_at, client_id,
      responsible_lawyer_id, court_name, counterparts,
      clients ( name ),
      responsible:members!matters_responsible_lawyer_id_fkey ( full_name )
    `,
    )
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });

  const { data: team } = await supabase
    .from("matter_team")
    .select("matter_id, member_id, role_in_matter, created_at");

  const myMatterIds = new Set(
    (team ?? [])
      .filter((t) => t.member_id === memberId)
      .map((t) => t.matter_id as string),
  );

  return (matters ?? [])
    .filter((m) => {
      if (scope !== "mis") return true;
      return (
        m.responsible_lawyer_id === memberId || myMatterIds.has(m.id as string)
      );
    })
    .map((matter) => {
      const client = Array.isArray(matter.clients)
        ? matter.clients[0]
        : matter.clients;
      const responsible = Array.isArray(matter.responsible)
        ? matter.responsible[0]
        : matter.responsible;
      const assigned = (team ?? []).find(
        (t) =>
          t.matter_id === matter.id &&
          t.member_id === matter.responsible_lawyer_id &&
          t.role_in_matter === "responsable",
      );
      const mine = (team ?? []).find(
        (t) => t.matter_id === matter.id && t.member_id === memberId,
      );
      return {
        id: matter.id as string,
        code: matter.code as string,
        title: matter.title as string,
        status: matter.status,
        stage: matter.stage,
        matter_type: (matter.matter_type as string) || "consultoria",
        priority: matter.priority as string,
        area: matter.area as string,
        procedural_deadline: matter.procedural_deadline as string | null,
        amount_cop: matter.amount_cop as number | null,
        opened_at: matter.opened_at as string | null,
        closed_at: matter.closed_at as string | null,
        client_id: matter.client_id as string,
        client_name: client?.name ?? "Cliente",
        responsible_lawyer_id: matter.responsible_lawyer_id as string,
        responsible_name: responsible?.full_name ?? "—",
        court_name: matter.court_name as string | null,
        counterparts: matter.counterparts as string | null,
        semaforo_level: "sin_fecha",
        days_remaining: null,
        age_business_days: null,
        assigned_at: (assigned?.created_at as string) ?? null,
        my_team_role: (mine?.role_in_matter as MatterBoardRow["my_team_role"]) ?? null,
      } as MatterBoardRow;
    });
}
