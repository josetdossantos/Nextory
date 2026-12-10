
-- Native execution grants are provisioned by a separate governance/admin identity.
-- The runtime orchestrator receives SELECT only; workers and users cannot self-grant.
CREATE TABLE IF NOT EXISTS native_execution_policy_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  repository TEXT NOT NULL,
  git_ref TEXT NOT NULL,
  template TEXT NOT NULL CHECK (template IN ('node-test-v1','android-debug-v1','godot-check-v1')),
  active BOOLEAN NOT NULL DEFAULT true,
  expires_at TIMESTAMPTZ,
  granted_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  revoked_by TEXT,
  CHECK ((active AND revoked_at IS NULL) OR NOT active)
);
CREATE INDEX IF NOT EXISTS native_execution_policy_lookup_idx
ON native_execution_policy_grants(tenant_id,project_id,actor_id,repository,git_ref,template)
WHERE active=true;
