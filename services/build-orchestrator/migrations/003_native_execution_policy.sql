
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

CREATE TABLE IF NOT EXISTS native_execution_policy_grant_events (
  sequence BIGSERIAL PRIMARY KEY,
  grant_id UUID NOT NULL,
  tenant_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('granted','revoked')),
  changed_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE OR REPLACE FUNCTION protect_native_execution_policy_grant() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Native execution grants cannot be deleted'; END IF;
  IF TG_OP='UPDATE' THEN
    IF NEW.id<>OLD.id OR NEW.tenant_id<>OLD.tenant_id OR NEW.project_id<>OLD.project_id OR
       NEW.actor_id<>OLD.actor_id OR NEW.repository<>OLD.repository OR NEW.git_ref<>OLD.git_ref OR
       NEW.template<>OLD.template OR NEW.granted_by<>OLD.granted_by OR NEW.created_at<>OLD.created_at OR
       NEW.expires_at IS DISTINCT FROM OLD.expires_at THEN
      RAISE EXCEPTION 'Native execution grant scope is immutable';
    END IF;
    IF NOT OLD.active OR NEW.active OR NEW.revoked_by IS NULL OR NEW.revoked_at IS NULL THEN
      RAISE EXCEPTION 'Native execution grants may only be revoked once';
    END IF;
    INSERT INTO native_execution_policy_grant_events(grant_id,tenant_id,project_id,actor_id,action,changed_by)
    VALUES(OLD.id,OLD.tenant_id,OLD.project_id,OLD.actor_id,'revoked',NEW.revoked_by);
    RETURN NEW;
  END IF;
  IF NOT NEW.active OR NEW.revoked_at IS NOT NULL OR NEW.revoked_by IS NOT NULL THEN RAISE EXCEPTION 'New grants must begin active and unrevoked'; END IF;
  IF NEW.granted_by IS NULL OR length(NEW.granted_by)=0 THEN RAISE EXCEPTION 'Grant issuer is required'; END IF;
  INSERT INTO native_execution_policy_grant_events(grant_id,tenant_id,project_id,actor_id,action,changed_by)
  VALUES(NEW.id,NEW.tenant_id,NEW.project_id,NEW.actor_id,'granted',NEW.granted_by);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS native_execution_policy_grant_guard ON native_execution_policy_grants;
CREATE TRIGGER native_execution_policy_grant_guard
BEFORE INSERT OR UPDATE OR DELETE ON native_execution_policy_grants
FOR EACH ROW EXECUTE FUNCTION protect_native_execution_policy_grant();
CREATE OR REPLACE FUNCTION reject_native_execution_policy_event_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'native_execution_policy_grant_events is append-only'; END;
$$;
DROP TRIGGER IF EXISTS native_execution_policy_events_append_only ON native_execution_policy_grant_events;
CREATE TRIGGER native_execution_policy_events_append_only
BEFORE UPDATE OR DELETE ON native_execution_policy_grant_events
FOR EACH ROW EXECUTE FUNCTION reject_native_execution_policy_event_mutation();
