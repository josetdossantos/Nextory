CREATE TABLE IF NOT EXISTS native_workers (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  capabilities JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL CHECK (status IN ('online','draining','offline','disabled')),
  max_concurrency INTEGER NOT NULL CHECK (max_concurrency BETWEEN 1 AND 64),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS native_workers_dispatch_idx ON native_workers(status,last_seen_at);

CREATE TABLE IF NOT EXISTS native_jobs (
  id UUID PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  repository TEXT NOT NULL,
  git_ref TEXT NOT NULL,
  commit_sha CHAR(40) NOT NULL,
  template TEXT NOT NULL CHECK (template IN ('node-test-v1','android-debug-v1','godot-check-v1')),
  template_version INTEGER NOT NULL DEFAULT 1 CHECK (template_version > 0),
  input JSONB NOT NULL DEFAULT '{}'::jsonb,\n  result JSONB,
  status TEXT NOT NULL CHECK (status IN ('queued','leased','running','succeeded','failed','cancelled','timed_out')),
  priority SMALLINT NOT NULL DEFAULT 0 CHECK (priority BETWEEN -10 AND 10),
  idempotency_key TEXT NOT NULL,
  worker_id TEXT REFERENCES native_workers(id),
  lease_token_hash CHAR(64),
  lease_expires_at TIMESTAMPTZ,
  attempt INTEGER NOT NULL DEFAULT 0 CHECK (attempt >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 1 CHECK (max_attempts BETWEEN 1 AND 5),
  timeout_seconds INTEGER NOT NULL DEFAULT 1800 CHECK (timeout_seconds BETWEEN 30 AND 14400),
  queued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id,idempotency_key),
  CHECK ((status IN ('leased','running') AND worker_id IS NOT NULL AND lease_token_hash IS NOT NULL AND lease_expires_at IS NOT NULL)
      OR status NOT IN ('leased','running'))
);
CREATE INDEX IF NOT EXISTS native_jobs_queue_idx ON native_jobs(priority DESC,queued_at ASC) WHERE status='queued';
CREATE INDEX IF NOT EXISTS native_jobs_tenant_idx ON native_jobs(tenant_id,created_at DESC);
CREATE INDEX IF NOT EXISTS native_jobs_lease_idx ON native_jobs(lease_expires_at) WHERE status IN ('leased','running');

CREATE TABLE IF NOT EXISTS native_job_events (
  sequence BIGSERIAL PRIMARY KEY,
  event_id UUID NOT NULL UNIQUE,
  job_id UUID NOT NULL REFERENCES native_jobs(id),
  tenant_id TEXT NOT NULL,
  actor_id TEXT,
  worker_id TEXT,
  event_type TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS native_job_events_job_idx ON native_job_events(job_id,sequence);

CREATE OR REPLACE FUNCTION reject_native_job_event_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'native_job_events is append-only'; END;
$$;
DROP TRIGGER IF EXISTS native_job_events_append_only ON native_job_events;
CREATE TRIGGER native_job_events_append_only
BEFORE UPDATE OR DELETE ON native_job_events
FOR EACH ROW EXECUTE FUNCTION reject_native_job_event_mutation();
