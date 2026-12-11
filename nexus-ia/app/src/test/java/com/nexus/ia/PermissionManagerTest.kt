package com.nexus.ia

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PermissionManagerTest {
    @Test fun declaredLocalActionsAreAllowed() {
        val manager = PermissionManager()
        assertTrue(manager.isAllowed(PermissionManager.Action.VIEW_HOME))
        assertTrue(manager.isAllowed(PermissionManager.Action.RUN_LOCAL_ALGORITHM_DEMO))
    }
    @Test fun unknownAndSensitiveActionsAreDenied() {
        val manager = PermissionManager()
        assertFalse(manager.isAllowed("ACCESS_PRIVATE_FILES"))
        assertFalse(manager.isAllowed("NETWORK_UPLOAD"))
        assertFalse(manager.isAllowed("EXECUTE_REPAIR"))
    }
}
