-- NEXORA Infrastructure 1.0 — initial durable control-plane schema
-- PostgreSQL 15+ recommended. Apply with a migration runner, never manually in production.
-- This migration stores operational metadata; artifact bytes belong in object storage.
BEGIN;

CREATE TABLE IF NOT EXISTS projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,62}$'),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 160),
  repository_url text,
  default_branch text NOT NULL DEFAULT 'main',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived','disabled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS workers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_key text NOT NULL UNIQUE,
  display_name text NOT NULL,
  worker_type text NOT NULL CHECK (worker_type IN ('github','android_build','database','diagnostic','repair','test','monitoring','documentation','general')),
  version text NOT NULL,
  status text NOT NULL DEFAULT 'offline' CHECK (status IN ('offline','idle','busy','draining','disabled','unhealthy')),
  capabilities jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(capabilities) = 'array'),
  last_heartbeat_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS workers_status_heartbeat_idx ON workers(status, last_heartbeat_at);

CREATE TABLE IF NOT EXISTS tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid REFERENCES projects(id) ON DELETE RESTRICT,
  task_type text NOT NULL,
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 240),
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','leased','running','succeeded','failed','cancelled','dead_letter')),
  priority smallint NOT NULL DEFAULT 100 CHECK (priority BETWEEN 0 AND 1000),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
  result jsonb CHECK (result IS NULL OR jsonb_typeof(result) = 'object'),
  requested_by text NOT NULL,
  required_capabilities jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(required_capabilities) = 'array'),
  assigned_worker_id uuid REFERENCES workers(id) ON DELETE RESTRICT,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 3 CHECK (max_attempts BETWEEN 1 AND 20),
  available_at timestamptz NOT NULL DEFAULT now(),
  lease_expires_at timestamptz,
  idempotency_key text UNIQUE,
  last_error_code text,
  last_error_summary text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CHECK ((status IN ('leased','running')) = (lease_expires_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS tasks_queue_idx ON tasks(priority DESC, available_at, created_at) WHERE status = 'queued';
CREATE INDEX IF NOT EXISTS tasks_worker_idx ON tasks(assigned_worker_id, status);
CREATE INDEX IF NOT EXISTS tasks_project_created_idx ON tasks(project_id, created_at DESC);

CREATE TABLE IF NOT EXISTS task_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE RESTRICT,
  worker_id uuid NOT NULL REFERENCES workers(id) ON DELETE RESTRICT,
  attempt_number integer NOT NULL CHECK (attempt_number > 0),
  status text NOT NULL CHECK (status IN ('started','succeeded','failed','lease_expired','cancelled')),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  error_code text,
  error_summary text,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(evidence) = 'object'),
  UNIQUE(task_id, attempt_number)
);
CREATE INDEX IF NOT EXISTS task_attempts_task_idx ON task_attempts(task_id, started_at DESC);

CREATE TABLE IF NOT EXISTS executions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE RESTRICT,
  attempt_id uuid REFERENCES task_attempts(id) ON DELETE RESTRICT,
  worker_id uuid NOT NULL REFERENCES workers(id) ON DELETE RESTRICT,
  operation_name text NOT NULL,
  risk_level text NOT NULL CHECK (risk_level IN ('R0','R1','R2','R3','R4')),
  status text NOT NULL CHECK (status IN ('started','succeeded','failed','denied','rolled_back')),
  input_digest char(64),
  output_summary text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX IF NOT EXISTS executions_task_idx ON executions(task_id, started_at DESC);

CREATE TABLE IF NOT EXISTS diagnostics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid REFERENCES projects(id) ON DELETE RESTRICT,
  task_id uuid REFERENCES tasks(id) ON DELETE RESTRICT,
  component text NOT NULL,
  severity text NOT NULL CHECK (severity IN ('info','warning','error','critical')),
  diagnostic_code text NOT NULL,
  summary text NOT NULL,
  evidence jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(evidence) = 'object'),
  detected_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS diagnostics_project_idx ON diagnostics(project_id, detected_at DESC);

CREATE TABLE IF NOT EXISTS repairs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid REFERENCES projects(id) ON DELETE RESTRICT,
  diagnostic_id uuid REFERENCES diagnostics(id) ON DELETE RESTRICT,
  task_id uuid REFERENCES tasks(id) ON DELETE RESTRICT,
  branch_name text,
  change_summary text NOT NULL,
  status text NOT NULL CHECK (status IN ('proposed','awaiting_approval','executing','validated','rejected','rolled_back','failed')),
  approval_reference text,
  before_revision text,
  after_revision text,
  validation_report jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(validation_report) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS test_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid REFERENCES projects(id) ON DELETE RESTRICT,
  task_id uuid REFERENCES tasks(id) ON DELETE RESTRICT,
  repair_id uuid REFERENCES repairs(id) ON DELETE RESTRICT,
  suite text NOT NULL,
  status text NOT NULL CHECK (status IN ('queued','running','passed','failed','cancelled')),
  report_uri text,
  summary jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(summary) = 'object'),
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS artifacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid REFERENCES projects(id) ON DELETE RESTRICT,
  task_id uuid REFERENCES tasks(id) ON DELETE RESTRICT,
  test_run_id uuid REFERENCES test_runs(id) ON DELETE RESTRICT,
  artifact_type text NOT NULL CHECK (artifact_type IN ('apk','aab','log','report','archive','other')),
  storage_uri text NOT NULL,
  filename text NOT NULL,
  sha256 char(64) NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  size_bytes bigint CHECK (size_bytes >= 0),
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS artifacts_project_idx ON artifacts(project_id, created_at DESC);

CREATE TABLE IF NOT EXISTS permission_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id text NOT NULL,
  capability text NOT NULL,
  resource text NOT NULL,
  access_level text NOT NULL CHECK (access_level IN ('read','write','execute')),
  policy_version integer NOT NULL CHECK (policy_version > 0),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS permission_grants_scope_idx ON permission_grants(actor_id, capability, resource) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS operation_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id text NOT NULL,
  actor_id text NOT NULL,
  capability text NOT NULL,
  resource text NOT NULL,
  access_level text NOT NULL CHECK (access_level IN ('read','write','execute')),
  purpose text NOT NULL,
  risk_level text NOT NULL CHECK (risk_level IN ('R0','R1','R2','R3','R4')),
  payload_digest char(64) NOT NULL CHECK (payload_digest ~ '^[a-f0-9]{64}$'),
  approved_by text NOT NULL,
  approved_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  revoked_at timestamptz,
  policy_version integer NOT NULL CHECK (policy_version > 0),
  UNIQUE(request_id, payload_digest)
);
CREATE INDEX IF NOT EXISTS approvals_active_idx ON operation_approvals(request_id, expires_at) WHERE consumed_at IS NULL AND revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS audit_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  actor_id text NOT NULL,
  worker_id uuid REFERENCES workers(id) ON DELETE RESTRICT,
  task_id uuid REFERENCES tasks(id) ON DELETE RESTRICT,
  operation text NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('allowed','denied','success','failure','rollback')),
  risk_level text NOT NULL CHECK (risk_level IN ('R0','R1','R2','R3','R4')),
  resource text NOT NULL,
  correlation_id text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details) = 'object')
);
CREATE INDEX IF NOT EXISTS audit_events_occurred_idx ON audit_events(occurred_at DESC);
CREATE INDEX IF NOT EXISTS audit_events_task_idx ON audit_events(task_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS agent_capabilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id uuid NOT NULL REFERENCES workers(id) ON DELETE RESTRICT,
  capability text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  policy_version integer NOT NULL CHECK (policy_version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(worker_id, capability)
);

COMMIT;
