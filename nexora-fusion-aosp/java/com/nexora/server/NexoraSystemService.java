package com.nexora.server;

import android.content.Context;
import android.os.Binder;
import android.os.Process;
import com.nexora.system.INexoraSystemService;

/**
 * AOSP-side contract demonstrator, not a complete PDP or operation executor.
 * Requires SystemServer registration, signature permission and reviewed SELinux policy.
 */
public final class NexoraSystemService extends INexoraSystemService.Stub {
    public static final String SERVICE_NAME = "nexora_system";
    public static final String PERMISSION = "com.nexora.permission.ACCESS_SYSTEM_SERVICE";
    public static final int ALLOW_READ_ONLY = 0;
    public static final int DENY_POLICY = 1;
    public static final int INVALID_REQUEST = 2;

    private static final int ACCESS_READ = 1;
    private static final long MAX_REQUEST_LIFETIME_MS = 60_000L;
    private static final String ALLOWED_CAPABILITY = "system.status.read";
    private static final String ALLOWED_RESOURCE = "android.system.status";
    private final Context context;

    public NexoraSystemService(Context context) {
        this.context = context;
    }

    @Override
    public String getProtocolVersion() {
        enforceCaller();
        return "1";
    }

    @Override
    public int evaluateOperation(String requestId, String capability, String resource,
            int accessLevel, long expiresAtEpochMillis) {
        enforceCaller();
        if (requestId == null || requestId.isEmpty() || requestId.length() > 128
                || capability == null || resource == null) {
            return INVALID_REQUEST;
        }
        long now = System.currentTimeMillis();
        if (expiresAtEpochMillis <= now
                || expiresAtEpochMillis > now + MAX_REQUEST_LIFETIME_MS) {
            return INVALID_REQUEST;
        }
        if (accessLevel != ACCESS_READ
                || !ALLOWED_CAPABILITY.equals(capability)
                || !ALLOWED_RESOURCE.equals(resource)) {
            return DENY_POLICY;
        }
        // Authorization decision only: no system state is read or modified.
        return ALLOW_READ_ONLY;
    }

    private void enforceCaller() {
        context.enforceCallingPermission(PERMISSION,
                "Caller lacks NEXORA system-service signature permission");
        int uid = Binder.getCallingUid();
        if (uid == Process.ROOT_UID || uid == Process.SHELL_UID) {
            throw new SecurityException("Root/shell callers are not implicitly trusted");
        }
    }
}
