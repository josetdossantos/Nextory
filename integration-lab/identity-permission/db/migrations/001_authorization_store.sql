CREATE TABLE IF NOT EXISTS identity_revocations (
  tenant_id TEXT NOT NULL,
  principal_id TEXT NOT NULL,
  revoked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reason_code TEXT NOT NULL DEFAULT 'REVOKED',
  PRIMARY KEY (tenant_id, principal_id)
);

CREATE TABLE IF NOT EXISTS permission_grants (
  tenant_id TEXT NOT NULL,
  grant_id TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  capability TEXT NOT NULL,
  resource TEXT NOT NULL,
  access_level TEXT NOT NULL CHECK (access_level IN ('read','write','execute')),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  PRIMARY KEY (tenant_id, grant_id)
);

CREATE INDEX IF NOT EXISTS permission_grants_scope_idx
  ON permission_grants (tenant_id, actor_id, capability, resource, access_level);

CREATE TABLE IF NOT EXISTS operation_approvals (
  tenant_id TEXT NOT NULL,
  approval_id TEXT NOT NULL,
  operation_digest CHAR(64) NOT NULL CHECK (operation_digest ~ '^[a-f0-9]{64}
  expires_at TIMESTAMPTZ NOT NULL,
  approved_by TEXT NOT NULL,
  consumed_at TIMESTAMPTZ,
  PRIMARY KEY (tenant_id, approval_id)
);

CREATE TABLE IF NOT EXISTS authorization_audit_events (
  event_id BIGSERIAL PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor_id TEXT,
  operation_id TEXT,
  outcome TEXT NOT NULL,
  decision_code TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS authorization_audit_tenant_time_idx
  ON authorization_audit_events (tenant_id, occurred_at DESC);
),
  expires_at TIMESTAMPTZ NOT NULL,
  approved_by TEXT NOT NULL,
  consumed_at TIMESTAMPTZ,
  PRIMARY KEY (tenant_id, approval_id)
);

CREATE TABLE IF NOT EXISTS authorization_audit_events (
  event_id BIGSERIAL PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actor_id TEXT,
  operation_id TEXT,
  outcome TEXT NOT NULL,
  decision_code TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS authorization_audit_tenant_time_idx
  ON authorization_audit_events (tenant_id, occurred_at DESC);
