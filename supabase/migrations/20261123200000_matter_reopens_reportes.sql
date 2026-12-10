-- Reportes + vistas asuntos — matter_reopens, días hábiles SQL, semáforo, RPC indicadores
-- Aplicar DESPUÉS de 20261123190000_activity_stage_labels.sql
-- NO modifica migraciones 000000–190000.
-- RLS: sin cambios de políticas existentes; nuevas tablas con select enabled / insert via trigger.

-- ---------------------------------------------------------------------------
-- 1) matter_reopens
-- ---------------------------------------------------------------------------

create table if not exists public.matter_reopens (
  id uuid primary key default gen_random_uuid(),
  matter_id uuid not null references public.matters (id) on delete cascade,
  reopened_at timestamptz not null default now(),
  reopened_by uuid references public.members (id) on delete set null,
  previous_status text not null
    check (previous_status in ('cerrado', 'archivado')),
  previous_closed_at date
);

create index if not exists matter_reopens_matter_id_idx
  on public.matter_reopens (matter_id, reopened_at desc);
create index if not exists matter_reopens_reopened_at_idx
  on public.matter_reopens (reopened_at desc);

comment on table public.matter_reopens is
  'Historial tipado de reaperturas (cerrado/archivado → abierto). No derivar de activity_log.';

alter table public.matter_reopens enable row level security;

drop policy if exists matter_reopens_select_enabled on public.matter_reopens;
create policy matter_reopens_select_enabled
  on public.matter_reopens for select
  to authenticated
  using (public.is_enabled_member());

-- Inserts solo vía trigger (security definer); bloqueo directo
drop policy if exists matter_reopens_insert_none on public.matter_reopens;
create policy matter_reopens_insert_none
  on public.matter_reopens for insert
  to authenticated
  with check (false);

create or replace function public.trg_log_matter_reopens()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and old.status in ('cerrado', 'archivado')
     and new.status = 'abierto'
  then
    insert into public.matter_reopens (
      matter_id, reopened_by, previous_status, previous_closed_at
    ) values (
      new.id,
      auth.uid(),
      old.status,
      old.closed_at
    );
    -- Limpiar cierre al reabrir
    new.closed_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists matters_reopen_log on public.matters;
create trigger matters_reopen_log
  before update on public.matters
  for each row execute function public.trg_log_matter_reopens();

-- ---------------------------------------------------------------------------
-- 2) Estructura SLA futura (vacía, enabled=false) — sin lógica activa
-- ---------------------------------------------------------------------------

create table if not exists public.matter_sla_defs (
  id uuid primary key default gen_random_uuid(),
  matter_type text not null,
  stage_key text,
  label text not null,
  max_business_days int not null check (max_business_days > 0),
  enabled boolean not null default false,
  created_at timestamptz not null default now(),
  unique (matter_type, stage_key, label)
);

comment on table public.matter_sla_defs is
  'Reservado para SLAs por tipo/etapa. Sin uso en v1 de reportes (enabled=false).';

alter table public.matter_sla_defs enable row level security;

drop policy if exists matter_sla_defs_select on public.matter_sla_defs;
create policy matter_sla_defs_select
  on public.matter_sla_defs for select
  to authenticated
  using (public.is_enabled_member());

drop policy if exists matter_sla_defs_admin on public.matter_sla_defs;
create policy matter_sla_defs_admin
  on public.matter_sla_defs for all
  to authenticated
  using (public.is_admin_member())
  with check (public.is_admin_member());

-- ---------------------------------------------------------------------------
-- 3) Config semáforo — ÚNICO lugar en SQL (espejo en src/lib/semaforo-config.ts)
--    Vencido: days < 0 | Urgente: ≤2 | Atención: 3–5 | En tiempo: >5
-- ---------------------------------------------------------------------------

create or replace function public.semaforo_urgente_max()
returns int
language sql
immutable
as $$ select 2 $$;

create or replace function public.semaforo_atencion_max()
returns int
language sql
immutable
as $$ select 5 $$;

comment on function public.semaforo_urgente_max() is
  'Umbral inclusivo días hábiles restantes → Urgente. Config central SQL.';
comment on function public.semaforo_atencion_max() is
  'Umbral inclusivo días hábiles restantes → Atención. Por encima = En tiempo.';

-- ---------------------------------------------------------------------------
-- 4) Días no hábiles (expande ends_on) + business days
-- ---------------------------------------------------------------------------

create or replace function public.is_non_business_day(p_day date)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    extract(dow from p_day) in (0, 6)
    or exists (
      select 1
      from public.non_business_days n
      where p_day >= n.day
        and p_day <= coalesce(n.ends_on, n.day)
    );
$$;

revoke all on function public.is_non_business_day(date) from public;
grant execute on function public.is_non_business_day(date) to authenticated;

create or replace function public.business_days_between(p_start date, p_end date)
returns int
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  d date;
  target date;
  dir int;
  cnt int := 0;
  guard int := 0;
begin
  if p_start is null or p_end is null then
    return null;
  end if;
  if p_start = p_end then
    return 0;
  end if;
  dir := case when p_end > p_start then 1 else -1 end;
  d := p_start;
  target := p_end;
  while d <> target loop
    d := d + dir;
    if not public.is_non_business_day(d) then
      cnt := cnt + dir;
    end if;
    guard := guard + 1;
    if guard > 5000 then
      exit;
    end if;
  end loop;
  return cnt;
end;
$$;

revoke all on function public.business_days_between(date, date) from public;
grant execute on function public.business_days_between(date, date) to authenticated;

create or replace function public.business_days_until(
  p_deadline date,
  p_today date default (timezone('America/Bogota', now()))::date
)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select public.business_days_between(p_today, p_deadline);
$$;

revoke all on function public.business_days_until(date, date) from public;
grant execute on function public.business_days_until(date, date) to authenticated;

create or replace function public.semaforo_level_for_days(p_days int)
returns text
language sql
immutable
as $$
  select case
    when p_days is null then 'sin_fecha'
    when p_days < 0 then 'vencido'
    when p_days <= public.semaforo_urgente_max() then 'urgente'
    when p_days <= public.semaforo_atencion_max() then 'atencion'
    else 'en_tiempo'
  end;
$$;

create or replace function public.semaforo_for_deadline(
  p_deadline date,
  p_today date default (timezone('America/Bogota', now()))::date
)
returns table (level text, days_remaining int)
language sql
stable
security definer
set search_path = public
as $$
  select
    public.semaforo_level_for_days(d.days)::text as level,
    d.days as days_remaining
  from (
    select case
      when p_deadline is null then null
      else public.business_days_until(p_deadline, p_today)
    end as days
  ) d;
$$;

revoke all on function public.semaforo_for_deadline(date, date) from public;
grant execute on function public.semaforo_for_deadline(date, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 5) Vista indicadores (security_invoker → respeta RLS de matters)
-- ---------------------------------------------------------------------------

create or replace view public.matters_indicators
with (security_invoker = true)
as
select
  m.id as matter_id,
  m.procedural_deadline,
  m.opened_at,
  m.closed_at,
  m.status,
  m.matter_type,
  s.level as semaforo_level,
  s.days_remaining,
  public.business_days_between(
    coalesce(m.opened_at, m.created_at::date),
    coalesce(m.closed_at, (timezone('America/Bogota', now()))::date)
  ) as age_business_days,
  case
    when m.status in ('cerrado', 'archivado')
      and m.closed_at is not null
      and m.procedural_deadline is not null
      and m.closed_at <= m.procedural_deadline
    then true
    when m.status in ('cerrado', 'archivado')
      and m.procedural_deadline is null
    then null
    when m.status in ('cerrado', 'archivado')
    then false
    else null
  end as closed_on_time
from public.matters m
cross join lateral public.semaforo_for_deadline(m.procedural_deadline) s
where m.deleted_at is null;

comment on view public.matters_indicators is
  'Días hábiles restantes, semáforo y antigüedad por asunto. Cálculo SQL central.';

grant select on public.matters_indicators to authenticated;

-- ---------------------------------------------------------------------------
-- 6) RPC: listado enriquecido para board (filtros opcionales)
-- ---------------------------------------------------------------------------

create or replace function public.rpc_matters_board(
  p_scope text default 'mis',
  p_semaforo text default null,
  p_matter_type text default null,
  p_status text default null,
  p_client_id uuid default null,
  p_lawyer_id uuid default null,
  p_team_role text default null,
  p_date_from date default null,
  p_date_to date default null,
  p_q text default null
)
returns table (
  id uuid,
  code text,
  title text,
  status text,
  stage text,
  matter_type text,
  priority text,
  area text,
  procedural_deadline date,
  amount_cop numeric,
  opened_at date,
  closed_at date,
  client_id uuid,
  client_name text,
  responsible_lawyer_id uuid,
  responsible_name text,
  court_name text,
  counterparts text,
  semaforo_level text,
  days_remaining int,
  age_business_days int,
  assigned_at timestamptz,
  my_team_role text
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if not public.is_enabled_member() then
    raise exception 'no autorizado';
  end if;

  return query
  select
    m.id,
    m.code,
    m.title,
    m.status,
    m.stage,
    m.matter_type,
    m.priority,
    m.area,
    m.procedural_deadline,
    m.amount_cop,
    m.opened_at,
    m.closed_at,
    m.client_id,
    c.name as client_name,
    m.responsible_lawyer_id,
    resp.full_name as responsible_name,
    m.court_name,
    m.counterparts,
    sem.level as semaforo_level,
    sem.days_remaining,
    public.business_days_between(
      coalesce(m.opened_at, m.created_at::date),
      coalesce(m.closed_at, (timezone('America/Bogota', now()))::date)
    ) as age_business_days,
    mt_resp.created_at as assigned_at,
    mt_me.role_in_matter as my_team_role
  from public.matters m
  join public.clients c on c.id = m.client_id
  join public.members resp on resp.id = m.responsible_lawyer_id
  cross join lateral public.semaforo_for_deadline(m.procedural_deadline) sem
  left join public.matter_team mt_resp
    on mt_resp.matter_id = m.id
   and mt_resp.member_id = m.responsible_lawyer_id
   and mt_resp.role_in_matter = 'responsable'
  left join public.matter_team mt_me
    on mt_me.matter_id = m.id
   and mt_me.member_id = v_uid
  where m.deleted_at is null
    and c.deleted_at is null
    and (
      p_scope is distinct from 'mis'
      or m.responsible_lawyer_id = v_uid
      or exists (
        select 1 from public.matter_team t
        where t.matter_id = m.id
          and t.member_id = v_uid
          and t.role_in_matter in ('responsable', 'colaborador', 'paralegal')
      )
    )
    and (p_semaforo is null or sem.level = p_semaforo)
    and (p_matter_type is null or m.matter_type = p_matter_type)
    and (p_status is null or m.status = p_status)
    and (p_client_id is null or m.client_id = p_client_id)
    and (
      p_lawyer_id is null
      or m.responsible_lawyer_id = p_lawyer_id
      or exists (
        select 1 from public.matter_team t2
        where t2.matter_id = m.id and t2.member_id = p_lawyer_id
      )
    )
    and (
      p_team_role is null
      or p_team_role = 'ambos'
      or (p_team_role = 'responsable' and m.responsible_lawyer_id = coalesce(p_lawyer_id, v_uid))
      or (
        p_team_role = 'apoyo'
        and exists (
          select 1 from public.matter_team t3
          where t3.matter_id = m.id
            and t3.member_id = coalesce(p_lawyer_id, v_uid)
            and t3.role_in_matter in ('colaborador', 'paralegal')
        )
      )
    )
    and (p_date_from is null or coalesce(m.opened_at, m.created_at::date) >= p_date_from)
    and (p_date_to is null or coalesce(m.opened_at, m.created_at::date) <= p_date_to)
    and (
      p_q is null
      or p_q = ''
      or m.title ilike '%' || p_q || '%'
      or m.code ilike '%' || p_q || '%'
    )
  order by m.updated_at desc;
end;
$$;

revoke all on function public.rpc_matters_board from public;
grant execute on function public.rpc_matters_board to authenticated;

-- ---------------------------------------------------------------------------
-- 7) RPC: snapshot reportes A–E (JSON)
-- ---------------------------------------------------------------------------

create or replace function public.rpc_reportes_snapshot(
  p_from date default null,
  p_to date default null,
  p_scope text default 'todos',
  p_lawyer_id uuid default null,
  p_matter_type text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_from date := coalesce(p_from, date_trunc('year', timezone('America/Bogota', now()))::date);
  v_to date := coalesce(p_to, (timezone('America/Bogota', now()))::date);
  v_today date := (timezone('America/Bogota', now()))::date;
  result jsonb;
begin
  if not public.is_enabled_member() then
    raise exception 'no autorizado';
  end if;

  with base as (
    select
      m.*,
      sem.level as semaforo_level,
      sem.days_remaining,
      public.business_days_between(
        coalesce(m.opened_at, m.created_at::date),
        coalesce(m.closed_at, v_today)
      ) as age_business_days,
      case
        when m.status in ('cerrado', 'archivado')
          and m.closed_at is not null
          and m.procedural_deadline is not null
          and m.closed_at <= m.procedural_deadline
        then true
        when m.status in ('cerrado', 'archivado')
          and m.procedural_deadline is null
        then null
        when m.status in ('cerrado', 'archivado')
        then false
        else null
      end as closed_on_time
    from public.matters m
    cross join lateral public.semaforo_for_deadline(m.procedural_deadline, v_today) sem
    where m.deleted_at is null
      and (
        p_scope is distinct from 'mis'
        or m.responsible_lawyer_id = v_uid
        or exists (
          select 1 from public.matter_team t
          where t.matter_id = m.id and t.member_id = v_uid
        )
      )
      and (p_lawyer_id is null or m.responsible_lawyer_id = p_lawyer_id)
      and (p_matter_type is null or m.matter_type = p_matter_type)
  ),
  active as (
    select * from base
    where status in ('abierto', 'en_pausa')
  ),
  closed_period as (
    select * from base
    where status in ('cerrado', 'archivado')
      and closed_at is not null
      and closed_at >= v_from
      and closed_at <= v_to
  ),
  opened_period as (
    select * from base
    where coalesce(opened_at, created_at::date) >= v_from
      and coalesce(opened_at, created_at::date) <= v_to
  ),
  exec_summary as (
    select jsonb_build_object(
      'periodo_from', v_from,
      'periodo_to', v_to,
      'activos', (select count(*)::int from active),
      'cerrados_periodo', (select count(*)::int from closed_period),
      'abiertos_periodo', (select count(*)::int from opened_period),
      'cerrados_a_tiempo', (
        select count(*)::int from closed_period where closed_on_time is true
      ),
      'cerrados_con_plazo', (
        select count(*)::int from closed_period where procedural_deadline is not null
      ),
      'pct_a_tiempo', (
        select case
          when count(*) filter (where procedural_deadline is not null) = 0 then null
          else round(
            100.0 * count(*) filter (where closed_on_time is true)
            / nullif(count(*) filter (where procedural_deadline is not null), 0),
            1
          )
        end
        from closed_period
      ),
      'vencidos_activos', (
        select count(*)::int from active where semaforo_level = 'vencido'
      ),
      'urgentes_activos', (
        select count(*)::int from active where semaforo_level = 'urgente'
      ),
      'reaperturas_periodo', (
        select count(*)::int
        from public.matter_reopens r
        where r.reopened_at::date >= v_from
          and r.reopened_at::date <= v_to
          and exists (select 1 from base b where b.id = r.matter_id)
      )
    ) as j
  ),
  monthly as (
    select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.month), '[]'::jsonb) as j
    from (
      select
        to_char(d.month, 'YYYY-MM') as month,
        (
          select count(*)::int from base b
          where coalesce(b.opened_at, b.created_at::date) >= d.month
            and coalesce(b.opened_at, b.created_at::date) < (d.month + interval '1 month')
        ) as abiertos,
        (
          select count(*)::int from base b
          where b.closed_at is not null
            and b.closed_at >= d.month
            and b.closed_at < (d.month + interval '1 month')
            and b.status in ('cerrado', 'archivado')
        ) as cerrados
      from generate_series(
        date_trunc('month', v_from::timestamp),
        date_trunc('month', v_to::timestamp),
        interval '1 month'
      ) as d(month)
    ) x
  ),
  by_status as (
    select coalesce(
      jsonb_agg(jsonb_build_object('status', s.status, 'n', s.n) order by s.n desc),
      '[]'::jsonb
    ) as j
    from (
      select status, count(*)::int as n from base group by status
    ) s
  ),
  actuaciones_dow as (
    select coalesce(
      jsonb_agg(jsonb_build_object('dow', d.dow, 'n', d.n) order by d.dow),
      '[]'::jsonb
    ) as j
    from (
      select extract(isodow from a.created_at at time zone 'America/Bogota')::int as dow,
             count(*)::int as n
      from public.actuaciones a
      join base b on b.id = a.matter_id
      where (a.created_at at time zone 'America/Bogota')::date >= v_from
        and (a.created_at at time zone 'America/Bogota')::date <= v_to
        and extract(isodow from a.created_at at time zone 'America/Bogota') between 1 and 5
      group by 1
    ) d
  ),
  by_semaforo as (
    select coalesce(
      jsonb_agg(jsonb_build_object('level', s.semaforo_level, 'n', s.n)),
      '[]'::jsonb
    ) as j
    from (
      select semaforo_level, count(*)::int as n from active group by semaforo_level
    ) s
  ),
  by_type_efficiency as (
    select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.matter_type), '[]'::jsonb) as j
    from (
      select
        matter_type,
        count(*) filter (where status in ('abierto', 'en_pausa'))::int as activos,
        round(avg(age_business_days) filter (
          where status in ('abierto', 'en_pausa')
        )::numeric, 1) as avg_age_business_days,
        count(*) filter (
          where status in ('cerrado', 'archivado')
            and closed_at >= v_from and closed_at <= v_to
            and closed_on_time is true
        )::int as cerrados_a_tiempo,
        count(*) filter (
          where status in ('cerrado', 'archivado')
            and closed_at >= v_from and closed_at <= v_to
            and procedural_deadline is not null
        )::int as cerrados_con_plazo,
        case
          when count(*) filter (
            where status in ('cerrado', 'archivado')
              and closed_at >= v_from and closed_at <= v_to
              and procedural_deadline is not null
          ) = 0 then null
          else round(
            100.0 * count(*) filter (
              where status in ('cerrado', 'archivado')
                and closed_at >= v_from and closed_at <= v_to
                and closed_on_time is true
            ) / nullif(count(*) filter (
              where status in ('cerrado', 'archivado')
                and closed_at >= v_from and closed_at <= v_to
                and procedural_deadline is not null
            ), 0),
            1
          )
        end as pct_a_tiempo
      from base
      group by matter_type
    ) t
  ),
  quality as (
    select jsonb_build_object(
      'tasa_cierre', (
        select case
          when (select count(*) from opened_period) + (select count(*) from closed_period) = 0
          then null
          else round(
            100.0 * (select count(*) from closed_period)
            / nullif(
              (select count(*) from opened_period) + (select count(*) from closed_period),
              0
            ),
            1
          )
        end
      ),
      'tasa_vencimiento', (
        select case
          when count(*) = 0 then null
          else round(
            100.0 * count(*) filter (where semaforo_level = 'vencido') / count(*),
            1
          )
        end
        from active
        where procedural_deadline is not null
      ),
      'reaperturas', (
        select count(*)::int
        from public.matter_reopens r
        where r.reopened_at::date >= v_from
          and r.reopened_at::date <= v_to
          and exists (select 1 from base b where b.id = r.matter_id)
      ),
      'avg_age_activos', (
        select round(avg(age_business_days)::numeric, 1) from active
      )
    ) as j
  )
  select jsonb_build_object(
    'generated_at', timezone('America/Bogota', now()),
    'today', v_today,
    'thresholds', jsonb_build_object(
      'urgente_max', public.semaforo_urgente_max(),
      'atencion_max', public.semaforo_atencion_max()
    ),
    'resumen', (select j from exec_summary),
    'evolucion_mensual', (select j from monthly),
    'por_estado', (select j from by_status),
    'actuaciones_lun_vie', (select j from actuaciones_dow),
    'por_semaforo', (select j from by_semaforo),
    'eficiencia_por_tipo', (select j from by_type_efficiency),
    'calidad', (select j from quality)
  )
  into result;

  return result;
end;
$$;

revoke all on function public.rpc_reportes_snapshot from public;
grant execute on function public.rpc_reportes_snapshot to authenticated;
