create table if not exists public.build_requests (
  request_id uuid primary key,
  owner_sub text not null,
  repository text not null,
  project_id text not null check (project_id in ('nexora', 'ninja-shobu-godot')),
  branch text not null,
  commit_sha char(40) not null,
  target text not null check (target = 'android-debug'),
  workflow_id text not null,
  idempotency_key text not null,
  dispatch_status text not null,
  status text not null,
  conclusion text,
  github_run_id bigint,
  run_url text,
  error_code text,
  consent_accepted_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  unique (owner_sub, idempotency_key)
);

create index if not exists build_requests_owner_created_idx
  on public.build_requests (owner_sub, created_at desc);

alter table public.build_requests enable row level security;
-- Access is exclusively through the backend service-role key. Never expose this key to clients.
