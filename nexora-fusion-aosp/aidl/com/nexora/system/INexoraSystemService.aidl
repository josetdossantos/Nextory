package com.nexora.system;

/** Evaluates a narrowly scoped request; does not execute operations. */
interface INexoraSystemService {
    String getProtocolVersion();

    /** 0=read-only allow, 1=policy deny, 2=invalid. Access: 1=READ, 2=WRITE, 3=EXECUTE, 4=ADMIN. */
    int evaluateOperation(
        String requestId,
        String capability,
        String resource,
        int accessLevel,
        long expiresAtEpochMillis
    );
}
