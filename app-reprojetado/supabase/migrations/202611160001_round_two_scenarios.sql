alter table public.study_sessions
  drop constraint if exists study_sessions_scenario_version_check;
alter table public.study_sessions
  add constraint study_sessions_scenario_version_check
  check (scenario_version in ('round-one-v1', 'fleet-demo'));

alter table public.task_runs
  drop constraint if exists task_runs_task_id_check;
alter table public.task_runs
  add constraint task_runs_task_id_check
  check (task_id in ('T1', 'T2', 'T3'));
