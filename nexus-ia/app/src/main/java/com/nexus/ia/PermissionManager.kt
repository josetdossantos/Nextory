package com.nexus.ia

/** Application-level default-deny gate for the Foundation release.
 * It does not replace Android OS permissions, isolation or a security review. */
class PermissionManager {
    enum class Action { VIEW_HOME, VIEW_TOOLS, VIEW_KNOWLEDGE, VIEW_ACTIVITY, RUN_LOCAL_SELF_CHECK, RUN_LOCAL_ALGORITHM_DEMO }
    private val allowed = setOf(
        "VIEW_HOME", "VIEW_TOOLS", "VIEW_KNOWLEDGE", "VIEW_ACTIVITY",
        "RUN_LOCAL_SELF_CHECK", "RUN_LOCAL_ALGORITHM_DEMO"
    )
    fun isAllowed(action: Action): Boolean = action.name in allowed
    fun isAllowed(action: String): Boolean = action in allowed
}
