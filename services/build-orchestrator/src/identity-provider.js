import { createRemoteJWKSet, jwtVerify } from "jose";

export function createOidcIdentityProvider({
  issuer, audience, jwksUrl, allowedSubjects = [], requiredClientId
}) {
  if (!issuer || !audience || !jwksUrl || allowedSubjects.length===0) {
    throw new Error("OIDC issuer, audience, JWKS URL and subject allowlist are required.");
  }
  const jwks=createRemoteJWKSet(new URL(jwksUrl));
  const allowlist=new Set(allowedSubjects);
  return {
    async authenticate(token) {
      if (typeof token!=="string" || token.length>8192) return null;
      try {
        const {payload}=await jwtVerify(token,jwks,{issuer,audience,algorithms:["RS256","ES256"],maxTokenAge:"10m",clockTolerance:30});
        const subject=payload.sub;
        if (typeof subject!=="string" || !allowlist.has(subject)) return null;
        if (requiredClientId && payload.azp!==requiredClientId && payload.client_id!==requiredClientId) return null;
        if (typeof payload.exp!=="number" || payload.exp*1000<=Date.now()) return null;
        return {
          id:subject, tenantId:typeof payload.tenant_id==="string"?payload.tenant_id:null, active:true,
          roles:Array.isArray(payload.roles)?payload.roles.filter(x=>typeof x==="string"):[],
          issuer:payload.iss
        };
      } catch { return null; }
    }
  };
}

export function createDatabasePermissionManager(pool) {
  return {
    async checkGrant({actor,scope}) {
      const result=await pool.query(
        `SELECT 1 FROM build_permission_grants
         WHERE actor_id=$1 AND capability='build:request' AND resource='josetdossantos/Nextory'
         AND project_id=$2 AND target=$3 AND git_ref=$4
         AND active=true AND (expires_at IS NULL OR expires_at>now())
         LIMIT 1`,
        [actor.id,scope.projectId,scope.target,scope.ref]
      );
      return result.rowCount?{allow:true}:{allow:false,reason:"active_permission_grant_required"};
    },
    async authorize({actor,capability,resource,scope,requestId}) {
      if (["workflow:read","workflow:logs:read"].includes(capability) && resource==="josetdossantos/Nextory") {
        const result=await pool.query(
          `SELECT 1 FROM workflow_permission_grants
           WHERE actor_id=$1 AND capability=$2 AND repository=$3
           AND active=true AND (expires_at IS NULL OR expires_at>now())
           LIMIT 1`,
          [actor.id,capability,resource]
        );
        return result.rowCount?{allow:true,grant:"active"}:{allow:false,reason:"active_workflow_permission_required"};
      }
      if (capability!=="build:dispatch" || resource!=="josetdossantos/Nextory") return {allow:false,reason:"scope_not_allowed"};
      const result=await pool.query(
        `SELECT 1 FROM build_approvals a
         JOIN build_requests r ON r.id=a.request_id
         JOIN build_permission_grants p ON p.actor_id=r.actor_id
         WHERE r.id=$1 AND r.actor_id=$2 AND r.project_id=$3 AND r.target=$4 AND r.git_ref=$5
         AND a.decision='approved' AND a.decided_by IS NOT NULL AND a.decided_by<>a.requested_by
         AND p.capability='build:request' AND p.resource=$6 AND p.project_id=$3 AND p.target=$4 AND p.git_ref=$5
         AND p.active=true AND (p.expires_at IS NULL OR p.expires_at>now())
         LIMIT 1`,
        [requestId,actor.id,scope.projectId,scope.target,scope.ref,resource]
      );
      return result.rowCount?{allow:true,approval:"human",grant:"active"}:{allow:false,reason:"active_permission_or_human_approval_required"};
    }
  };
}

export function createDatabaseOperationGateway(pool) {
  return {
    async execute({actor,capability,resource,authorization,requestId,operation}) {
      if (authorization?.allow!==true || typeof actor?.id!=="string") {
        const error=new Error("Operation Gateway denied execution.");
        error.code="OPERATION_DENIED"; error.status=403; throw error;
      }
      let allowed=false;
      if(capability==="build:dispatch" && resource==="josetdossantos/Nextory") {
        const result=await pool.query(
          `SELECT 1 FROM build_requests r
           JOIN build_approvals a ON a.request_id=r.id
           JOIN build_permission_grants p ON p.actor_id=r.actor_id
           WHERE r.id=$1 AND r.status='authorized' AND r.actor_id=$2
           AND a.decision='approved' AND a.decided_by IS NOT NULL AND a.decided_by<>a.requested_by
           AND p.capability='build:request' AND p.resource=$3
           AND p.project_id=r.project_id AND p.target=r.target AND p.git_ref=r.git_ref
           AND p.active=true AND (p.expires_at IS NULL OR p.expires_at>now())
           LIMIT 1`,
          [requestId,actor.id,resource]
        );
        allowed=result.rowCount===1;
      } else if(capability==="artifact:store" && resource==="build-artifacts") {
        const result=await pool.query(
          "SELECT 1 FROM build_requests WHERE id=$1 AND actor_id=$2 AND status='succeeded' AND workflow_run_id IS NOT NULL AND source_sha IS NOT NULL",
          [requestId,actor.id]
        );
        allowed=result.rowCount===1;
      } else if(["workflow:read","workflow:logs:read"].includes(capability) && resource==="josetdossantos/Nextory") {
        const result=await pool.query(
          `SELECT 1 FROM workflow_permission_grants
           WHERE actor_id=$1 AND capability=$2 AND repository=$3
           AND active=true AND (expires_at IS NULL OR expires_at>now())
           LIMIT 1`,
          [actor.id,capability,resource]
        );
        allowed=result.rowCount===1;
      } else if(capability==="artifact:download" && resource==="build-artifacts") {
        const result=await pool.query(
          `SELECT 1 FROM build_requests r JOIN build_artifacts a ON a.request_id=r.id
           WHERE r.id=$1 AND r.actor_id=$2 AND r.status='ready' AND a.expires_at>now()`,
          [requestId,actor.id]
        );
        allowed=result.rowCount===1;
      }
      if(!allowed) {
        const error=new Error("Operation Gateway execution-time authorization recheck failed.");
        error.code="EXECUTION_RECHECK_FAILED"; error.status=403; throw error;
      }
      return operation();
    }
  };
}


export function createOidcWorkerIdentityProvider({
  issuer, audience, jwksUrl, subjectBindings = {}, requiredClientId
}) {
  if (!issuer || !audience || !jwksUrl || !subjectBindings || Object.keys(subjectBindings).length === 0) {
    throw new Error("Worker OIDC configuration and explicit subject bindings are required.");
  }
  const jwks = createRemoteJWKSet(new URL(jwksUrl));
  const entries = Object.entries(subjectBindings);
  for (const [subject, binding] of entries) {
    if (!subject || !binding || typeof binding.workerId !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{1,127}$/.test(binding.workerId) ||
        typeof binding.tenantId !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{1,127}$/.test(binding.tenantId)) {
      throw new Error("Every worker subject must map to a valid workerId and tenantId.");
    }
  }
  const bindings = new Map(entries);
  return {
    async authenticate(token) {
      if (typeof token !== "string" || token.length > 8192) return null;
      try {
        const { payload } = await jwtVerify(token, jwks, {
          issuer, audience, algorithms: ["RS256", "ES256"],
          maxTokenAge: "5m", clockTolerance: 15
        });
        const binding = bindings.get(payload.sub);
        if (!binding || !Array.isArray(payload.roles) || !payload.roles.includes("nexora:native-worker")) return null;
        if (requiredClientId && payload.azp !== requiredClientId && payload.client_id !== requiredClientId) return null;
        if (typeof payload.exp !== "number" || payload.exp * 1000 <= Date.now()) return null;
        if (payload.tenant_id && payload.tenant_id !== binding.tenantId) return null;
        return Object.freeze({ id: binding.workerId, tenantId: binding.tenantId, active: true, roles: ["nexora:native-worker"], issuer: payload.iss });
      } catch { return null; }
    }
  };
}
