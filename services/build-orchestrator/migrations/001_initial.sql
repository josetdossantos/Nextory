CREATE TABLE IF NOT EXISTS build_requests (
  id UUID PRIMARY KEY,
  actor_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  target TEXT NOT NULL,
  git_ref TEXT NOT NULL,
  expected_sha CHAR(40),
  source_sha CHAR(40),
  status TEXT NOT NULL CHECK (status IN (
    'received','awaiting_approval','authorized','dispatching','queued','running','succeeded',
    'verifying','ready','denied','failed','cancelled','verification_failed','expired'
  )),
  workflow_run_id BIGINT,
  workflow_run_attempt INTEGER,
  failure_code TEXT,
  artifact_sha256 CHAR(64),
  artifact_size BIGINT,
  artifact_object_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS build_requests_actor_created_idx ON build_requests(actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS build_requests_run_idx ON build_requests(workflow_run_id) WHERE workflow_run_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS build_idempotency (
  actor_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  request_id UUID NOT NULL REFERENCES build_requests(id) ON DELETE CASCADE,
  fingerprint CHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(actor_id, idempotency_key)
);

CREATE TABLE IF NOT EXISTS build_permission_grants (
  id UUID PRIMARY KEY,
  actor_id TEXT NOT NULL,
  capability TEXT NOT NULL CHECK (capability='build:request'),
  resource TEXT NOT NULL CHECK (resource='josetdossantos/Nextory'),
  project_id TEXT NOT NULL,
  target TEXT NOT NULL,
  git_ref TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  expires_at TIMESTAMPTZ,
  granted_by TEXT NOT NULL,
  revoked_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  CHECK ((active AND revoked_at IS NULL AND revoked_by IS NULL) OR
         (NOT active AND revoked_at IS NOT NULL AND revoked_by IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS build_permission_lookup_idx
  ON build_permission_grants(actor_id,capability,resource,project_id,target,git_ref)
  WHERE active=true;
CREATE UNIQUE INDEX IF NOT EXISTS build_permission_active_unique_idx
  ON build_permission_grants(actor_id,project_id,target,git_ref)
  WHERE active=true;

CREATE TABLE IF NOT EXISTS workflow_permission_grants (
  id UUID PRIMARY KEY,
  actor_id TEXT NOT NULL,
  capability TEXT NOT NULL CHECK (capability IN ('workflow:read','workflow:logs:read')),
  repository TEXT NOT NULL CHECK (repository='josetdossantos/Nextory'),
  active BOOLEAN NOT NULL DEFAULT true,
  expires_at TIMESTAMPTZ,
  granted_by TEXT NOT NULL,
  revoked_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  CHECK ((active AND revoked_at IS NULL AND revoked_by IS NULL) OR
         (NOT active AND revoked_at IS NOT NULL AND revoked_by IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS workflow_permission_lookup_idx
  ON workflow_permission_grants(actor_id,capability,repository)
  WHERE active=true;
CREATE UNIQUE INDEX IF NOT EXISTS workflow_permission_active_unique_idx
  ON workflow_permission_grants(actor_id,capability,repository)
  WHERE active=true;

CREATE OR REPLACE FUNCTION audit_workflow_permission_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  IF TG_OP='DELETE' THEN
    RAISE EXCEPTION 'Workflow permission grants must be revoked, not deleted';
  END IF;
  IF TG_OP='UPDATE' THEN
    IF OLD.active=false OR NEW.active=true OR
       NEW.id IS DISTINCT FROM OLD.id OR
       NEW.actor_id IS DISTINCT FROM OLD.actor_id OR
       NEW.capability IS DISTINCT FROM OLD.capability OR
       NEW.repository IS DISTINCT FROM OLD.repository OR
       NEW.expires_at IS DISTINCT FROM OLD.expires_at OR
       NEW.granted_by IS DISTINCT FROM OLD.granted_by OR
       NEW.created_at IS DISTINCT FROM OLD.created_at OR
       NEW.revoked_by IS NULL OR NEW.revoked_at IS NULL THEN
      RAISE EXCEPTION 'Workflow permission scope is immutable; create a new grant';
    END IF;
    INSERT INTO build_audit(event_id,actor_id,event_type,decision,metadata)
    VALUES(gen_random_uuid(),NEW.revoked_by,'workflow.permission_revoked','deny',
      jsonb_build_object('grantId',NEW.id,'actorId',NEW.actor_id,'capability',NEW.capability,'repository',NEW.repository,'revokedAt',NEW.revoked_at));
    RETURN NEW;
  END IF;
  INSERT INTO build_audit(event_id,actor_id,event_type,decision,metadata)
  VALUES(gen_random_uuid(),NEW.granted_by,'workflow.permission_granted','allow',
    jsonb_build_object('grantId',NEW.id,'actorId',NEW.actor_id,'capability',NEW.capability,'repository',NEW.repository,'expiresAt',NEW.expires_at));
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS workflow_permission_audit ON workflow_permission_grants;
CREATE TRIGGER workflow_permission_audit
AFTER INSERT OR UPDATE OR DELETE ON workflow_permission_grants
FOR EACH ROW EXECUTE FUNCTION audit_workflow_permission_change();

CREATE TABLE IF NOT EXISTS build_approvals (
  id UUID PRIMARY KEY,
  request_id UUID NOT NULL REFERENCES build_requests(id) ON DELETE CASCADE,
  requested_by TEXT NOT NULL,
  decided_by TEXT,
  decision TEXT NOT NULL CHECK (decision IN ('pending','approved','denied')),
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_at TIMESTAMPTZ,
  CHECK (decided_by IS NULL OR decided_by <> requested_by),
  CHECK ((decision='pending' AND decided_by IS NULL AND decided_at IS NULL) OR
         (decision IN ('approved','denied') AND decided_by IS NOT NULL AND decided_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS build_approvals_request_idx ON build_approvals(request_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS build_approvals_one_pending_idx ON build_approvals(request_id) WHERE decision='pending';

CREATE TABLE IF NOT EXISTS build_audit (
  sequence BIGSERIAL PRIMARY KEY,
  event_id UUID NOT NULL UNIQUE,
  request_id UUID,
  actor_id TEXT,
  event_type TEXT NOT NULL,
  decision TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS build_audit_request_idx ON build_audit(request_id, created_at);

CREATE TABLE IF NOT EXISTS github_webhook_deliveries (
  delivery_id TEXT PRIMARY KEY,
  event_name TEXT NOT NULL,
  payload_sha256 CHAR(64) NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS build_artifacts (
  request_id UUID PRIMARY KEY REFERENCES build_requests(id) ON DELETE CASCADE,
  object_key TEXT NOT NULL UNIQUE,
  sha256 CHAR(64) NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
  package_id TEXT NOT NULL,
  signing_cert_sha256 CHAR(64) NOT NULL,
  verified_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE OR REPLACE FUNCTION reject_build_audit_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'build_audit is append-only';
END;
$$;
DROP TRIGGER IF EXISTS build_audit_append_only ON build_audit;
CREATE TRIGGER build_audit_append_only
BEFORE UPDATE OR DELETE ON build_audit
FOR EACH ROW EXECUTE FUNCTION reject_build_audit_mutation();

CREATE OR REPLACE FUNCTION audit_build_permission_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  IF TG_OP='DELETE' THEN
    RAISE EXCEPTION 'Permission grants must be revoked, not deleted';
  END IF;
  IF TG_OP='UPDATE' THEN
    IF OLD.active=false OR NEW.active=true OR
       NEW.actor_id IS DISTINCT FROM OLD.actor_id OR
       NEW.capability IS DISTINCT FROM OLD.capability OR
       NEW.resource IS DISTINCT FROM OLD.resource OR
       NEW.project_id IS DISTINCT FROM OLD.project_id OR
       NEW.target IS DISTINCT FROM OLD.target OR
       NEW.git_ref IS DISTINCT FROM OLD.git_ref OR
       NEW.expires_at IS DISTINCT FROM OLD.expires_at OR
       NEW.granted_by IS DISTINCT FROM OLD.granted_by THEN
      RAISE EXCEPTION 'Permission grant scope is immutable; create a new grant';
    END IF;
    INSERT INTO build_audit(event_id,actor_id,event_type,decision,metadata)
    VALUES(gen_random_uuid(),NEW.revoked_by,'permission.revoked','deny',
      jsonb_build_object('grantId',NEW.id,'actorId',NEW.actor_id,'projectId',NEW.project_id,
        'target',NEW.target,'ref',NEW.git_ref,'revokedAt',NEW.revoked_at));
    RETURN NEW;
  END IF;
  INSERT INTO build_audit(event_id,actor_id,event_type,decision,metadata)
  VALUES(gen_random_uuid(),NEW.granted_by,'permission.granted','allow',
    jsonb_build_object('grantId',NEW.id,'actorId',NEW.actor_id,'projectId',NEW.project_id,
      'target',NEW.target,'ref',NEW.git_ref,'expiresAt',NEW.expires_at));
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS build_permission_audit ON build_permission_grants;
CREATE TRIGGER build_permission_audit
AFTER INSERT OR UPDATE OR DELETE ON build_permission_grants
FOR EACH ROW EXECUTE FUNCTION audit_build_permission_change();

CREATE OR REPLACE FUNCTION protect_build_approval() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE request_actor TEXT;
DECLARE request_status TEXT;
BEGIN
  IF TG_OP='DELETE' THEN
    RAISE EXCEPTION 'Approval records cannot be deleted';
  END IF;
  IF TG_OP='INSERT' THEN
    SELECT actor_id,status INTO request_actor,request_status FROM build_requests WHERE id=NEW.request_id;
    IF request_actor IS NULL OR request_actor<>NEW.requested_by OR request_status<>'awaiting_approval' OR
       NEW.decision<>'pending' OR NEW.decided_by IS NOT NULL OR NEW.decided_at IS NOT NULL THEN
      RAISE EXCEPTION 'Only a pending approval for the owning requester may be created';
    END IF;
    RETURN NEW;
  END IF;
  IF OLD.decision<>'pending' OR NEW.decision NOT IN ('approved','denied') OR
     NEW.request_id IS DISTINCT FROM OLD.request_id OR
     NEW.requested_by IS DISTINCT FROM OLD.requested_by OR
     NEW.created_at IS DISTINCT FROM OLD.created_at OR
     NEW.decided_by IS NULL OR NEW.decided_by=NEW.requested_by OR NEW.decided_at IS NULL THEN
    RAISE EXCEPTION 'Approval decision is immutable and must be made by a separate approver';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS protect_build_approval_trigger ON build_approvals;
CREATE TRIGGER protect_build_approval_trigger
BEFORE INSERT OR UPDATE OR DELETE ON build_approvals
FOR EACH ROW EXECUTE FUNCTION protect_build_approval();

CREATE OR REPLACE FUNCTION audit_build_approval_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
  IF TG_OP='UPDATE' THEN
    INSERT INTO build_audit(event_id,request_id,actor_id,event_type,decision,metadata)
    VALUES(gen_random_uuid(),NEW.request_id,NEW.decided_by,'build.approval',NEW.decision,
      jsonb_build_object('requesterId',NEW.requested_by,'reason',NEW.reason));
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS audit_build_approval_trigger ON build_approvals;
CREATE TRIGGER audit_build_approval_trigger
AFTER UPDATE ON build_approvals
FOR EACH ROW EXECUTE FUNCTION audit_build_approval_change();
