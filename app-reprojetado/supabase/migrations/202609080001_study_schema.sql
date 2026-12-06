create extension if not exists pgcrypto;

create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  participant_code text not null check (participant_code ~ '^P[0-9]{2,3}$'),
  scenario_version text not null check (scenario_version = 'round-one-v1'),
  app_build text not null,
  status text not null check (status in ('running', 'paused', 'closing', 'ended')),
  consent_metrics_at timestamptz not null,
  started_at timestamptz not null,
  paused_at timestamptz,
  accumulated_pause_ms bigint not null default 0 check (accumulated_pause_ms >= 0),
  closing_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists study_sessions_one_active
  on public.study_sessions ((true))
  where status in ('running', 'paused', 'closing');

create table if not exists public.task_runs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.study_sessions(id),
  task_id text not null check (task_id in ('T1', 'T2')),
  attempt integer not null check (attempt > 0),
  status text not null check (status in ('running', 'paused', 'completed', 'cancelled')),
  started_at timestamptz not null,
  paused_at timestamptz,
  accumulated_pause_ms bigint not null default 0 check (accumulated_pause_ms >= 0),
  ended_at timestamptz,
  cancel_reason text check (cancel_reason is null or length(cancel_reason) <= 500)
);

create unique index if not exists task_runs_one_active_per_session
  on public.task_runs (session_id)
  where status in ('running', 'paused');

create table if not exists public.interaction_events (
  id uuid primary key,
  session_id uuid not null references public.study_sessions(id),
  task_run_id uuid references public.task_runs(id),
  client_instance_id uuid not null,
  sequence_no bigint not null check (sequence_no >= 0),
  schema_version integer not null check (schema_version = 1),
  kind text not null,
  client_monotonic_ms double precision not null check (client_monotonic_ms >= 0),
  client_wall_time timestamptz not null,
  server_received_at timestamptz not null default now(),
  route text not null check (length(route) <= 200),
  target_id text check (target_id is null or length(target_id) <= 120),
  payload jsonb not null default '{}'::jsonb
);

create unique index if not exists interaction_events_idempotency
  on public.interaction_events (session_id, client_instance_id, sequence_no);
create index if not exists interaction_events_recent
  on public.interaction_events (session_id, server_received_at desc);

create table if not exists public.pointer_chunks (
  id uuid primary key,
  session_id uuid not null references public.study_sessions(id),
  task_run_id uuid references public.task_runs(id),
  client_instance_id uuid not null,
  started_monotonic_ms double precision not null check (started_monotonic_ms >= 0),
  ended_monotonic_ms double precision not null check (ended_monotonic_ms >= started_monotonic_ms),
  route text not null check (length(route) <= 200),
  samples jsonb not null,
  server_received_at timestamptz not null default now()
);

create index if not exists pointer_chunks_recent
  on public.pointer_chunks (session_id, ended_monotonic_ms desc);

create table if not exists public.participant_presence (
  session_id uuid not null references public.study_sessions(id),
  client_instance_id uuid not null,
  route text not null check (length(route) <= 200),
  selected_bike_id text,
  visibility text not null check (visibility in ('visible', 'hidden')),
  viewport_width integer not null check (viewport_width > 0),
  viewport_height integer not null check (viewport_height > 0),
  pending_event_count integer not null default 0 check (pending_event_count >= 0),
  pending_pointer_chunk_count integer not null default 0 check (pending_pointer_chunk_count >= 0),
  last_seen_at timestamptz not null default now(),
  primary key (session_id, client_instance_id)
);

create table if not exists public.researcher_annotations (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.study_sessions(id),
  task_run_id uuid references public.task_runs(id),
  kind text not null check (kind in ('help_requested', 'help_offered', 'technical_interruption', 'decision_verbalized', 'completed_without_help', 'observer_note')),
  note text check (note is null or length(note) <= 500),
  created_at timestamptz not null default now()
);

create or replace view public.study_session_event_counts as
select
  session_id,
  count(*)::bigint as event_count,
  count(*) filter (where kind = 'semantic_click')::bigint as semantic_click_count,
  count(*) filter (where kind = 'unclassified_click')::bigint as unclassified_click_count,
  count(*) filter (where kind = 'bike_opened')::bigint as bike_open_count,
  count(*) filter (where kind = 'map_marker_selected')::bigint as map_marker_count,
  count(*) filter (where kind = 'map_pan_completed')::bigint as map_pan_count,
  count(*) filter (where kind = 'map_zoom_changed')::bigint as map_zoom_count,
  max(server_received_at) as latest_event_at
from public.interaction_events
group by session_id;

alter table public.study_sessions enable row level security;
alter table public.task_runs enable row level security;
alter table public.interaction_events enable row level security;
alter table public.pointer_chunks enable row level security;
alter table public.participant_presence enable row level security;
alter table public.researcher_annotations enable row level security;

revoke all on public.study_sessions from anon, authenticated;
revoke all on public.task_runs from anon, authenticated;
revoke all on public.interaction_events from anon, authenticated;
revoke all on public.pointer_chunks from anon, authenticated;
revoke all on public.participant_presence from anon, authenticated;
revoke all on public.researcher_annotations from anon, authenticated;
revoke all on public.study_session_event_counts from anon, authenticated;
