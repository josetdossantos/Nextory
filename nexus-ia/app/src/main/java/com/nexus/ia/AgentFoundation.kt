package com.nexus.ia

/**
 * Deterministic, local-only agent coordination primitives.
 * This module does not execute code, call models, access the network, or grant permissions.
 */
enum class AgentRole {
    RESEARCHER, ARCHITECT, DEVELOPER, QA, SECURITY_REVIEWER, LIBRARIAN, COORDINATOR
}

enum class AgentCapability {
    RESEARCH, DESIGN, PROPOSE_CHANGE, RUN_LOCAL_TESTS, REVIEW_SECURITY, DOCUMENT, COORDINATE
}

enum class AgentTrust {
    LOCAL_DETERMINISTIC, MODEL_ASSISTED
}

data class AgentDescriptor(
    val id: String,
    val role: AgentRole,
    val version: String,
    val capabilities: Set<AgentCapability>,
    val trust: AgentTrust = AgentTrust.LOCAL_DETERMINISTIC,
    val inputSchema: String,
    val outputSchema: String
)

class AgentRegistry {
    private val agents = linkedMapOf<String, AgentDescriptor>()

    companion object {
        /** Seven local role descriptors; registration does not start workers or call models. */
        fun foundationDefaults(): AgentRegistry = AgentRegistry().apply {
            val defaults = listOf(
                AgentDescriptor("researcher.local", AgentRole.RESEARCHER, "0.1.0", setOf(AgentCapability.RESEARCH), inputSchema = "research.input.v1", outputSchema = "research.output.v1"),
                AgentDescriptor("architect.local", AgentRole.ARCHITECT, "0.1.0", setOf(AgentCapability.DESIGN), inputSchema = "architecture.input.v1", outputSchema = "architecture.output.v1"),
                AgentDescriptor("developer.local", AgentRole.DEVELOPER, "0.1.0", setOf(AgentCapability.PROPOSE_CHANGE), inputSchema = "change.input.v1", outputSchema = "change.proposal.v1"),
                AgentDescriptor("qa.local", AgentRole.QA, "0.1.0", setOf(AgentCapability.RUN_LOCAL_TESTS), inputSchema = "qa.input.v1", outputSchema = "qa.result.v1"),
                AgentDescriptor("security.local", AgentRole.SECURITY_REVIEWER, "0.1.0", setOf(AgentCapability.REVIEW_SECURITY), inputSchema = "security.input.v1", outputSchema = "security.report.v1"),
                AgentDescriptor("librarian.local", AgentRole.LIBRARIAN, "0.1.0", setOf(AgentCapability.DOCUMENT), inputSchema = "document.input.v1", outputSchema = "document.output.v1"),
                AgentDescriptor("coordinator.local", AgentRole.COORDINATOR, "0.1.0", setOf(AgentCapability.COORDINATE), inputSchema = "plan.input.v1", outputSchema = "plan.output.v1")
            )
            defaults.forEach { register(it) }
        }
    }

    fun register(agent: AgentDescriptor): Boolean {
        require(agent.id.isNotBlank() && agent.id.length <= 96)
        require(agent.version.isNotBlank() && agent.version.length <= 32)
        require(agent.inputSchema.isNotBlank() && agent.outputSchema.isNotBlank())
        if (agents.containsKey(agent.id)) return false
        agents[agent.id] = agent.copy(capabilities = agent.capabilities.toSet())
        return true
    }

    fun find(agentId: String): AgentDescriptor? = agents[agentId]

    fun supports(agentId: String, capability: AgentCapability): Boolean =
        agents[agentId]?.capabilities?.contains(capability) == true

    fun list(): List<AgentDescriptor> = agents.values.sortedBy { it.id }
}

enum class TaskState { PENDING, RUNNING, SUCCEEDED, FAILED, CANCELLED }

data class AgentTaskSpec(
    val id: String,
    val projectId: String,
    val agentId: String,
    val capability: AgentCapability,
    val dependsOn: Set<String> = emptySet(),
    /** Serialized, non-secret task input. Interpreted only by the owning local worker. */
    val input: String = ""
)

data class AgentTaskSnapshot(
    val spec: AgentTaskSpec,
    val state: TaskState,
    val resultSummary: String? = null
)

class TaskOrchestrator {
    private val tasks = linkedMapOf<String, AgentTaskSnapshot>()

    @Synchronized
    fun enqueueAll(specs: List<AgentTaskSpec>): Boolean {
        if (specs.isEmpty()) return true
        val incoming = specs.associateBy { it.id }
        if (incoming.size != specs.size) return false
        if (specs.any { it.id.isBlank() || it.id.length > 96 ||
                    it.projectId.isBlank() || it.projectId.length > 96 ||
                    it.agentId.isBlank() || it.dependsOn.contains(it.id) ||
                    it.input.length > 16_384 || tasks.containsKey(it.id) }) return false

        val combined = tasks.mapValues { it.value.spec }.toMutableMap()
        for (spec in specs) combined[spec.id] = spec
        for (spec in specs) {
            for (dependencyId in spec.dependsOn) {
                val dependency = combined[dependencyId] ?: return false
                if (dependency.projectId != spec.projectId) return false
            }
        }
        if (hasCycle(specs, combined)) return false

        specs.sortedBy { it.id }.forEach {
            tasks[it.id] = AgentTaskSnapshot(it.copy(dependsOn = it.dependsOn.toSet()), TaskState.PENDING)
        }
        return true
    }

    @Synchronized
    fun readyTasks(projectId: String): List<AgentTaskSnapshot> =
        tasks.values.asSequence()
            .filter { it.spec.projectId == projectId && it.state == TaskState.PENDING }
            .filter { task -> task.spec.dependsOn.all { tasks[it]?.state == TaskState.SUCCEEDED } }
            .sortedBy { it.spec.id }
            .toList()

    @Synchronized
    fun start(taskId: String, projectId: String, registry: AgentRegistry): Boolean {
        val task = tasks[taskId] ?: return false
        if (task.spec.projectId != projectId || task.state != TaskState.PENDING) return false
        if (task.spec.dependsOn.any { tasks[it]?.state != TaskState.SUCCEEDED }) return false
        if (!registry.supports(task.spec.agentId, task.spec.capability)) return false
        tasks[taskId] = task.copy(state = TaskState.RUNNING)
        return true
    }

    @Synchronized
    fun complete(taskId: String, projectId: String, success: Boolean, summary: String): Boolean {
        val task = tasks[taskId] ?: return false
        if (task.spec.projectId != projectId || task.state != TaskState.RUNNING) return false
        if (summary.length > 2_000) return false
        tasks[taskId] = task.copy(
            state = if (success) TaskState.SUCCEEDED else TaskState.FAILED,
            resultSummary = summary
        )
        return true
    }

    @Synchronized
    fun cancel(taskId: String, projectId: String): Boolean {
        val task = tasks[taskId] ?: return false
        if (task.spec.projectId != projectId ||
            task.state == TaskState.SUCCEEDED ||
            task.state == TaskState.FAILED ||
            task.state == TaskState.CANCELLED) return false
        tasks[taskId] = task.copy(state = TaskState.CANCELLED)
        return true
    }

    @Synchronized
    fun snapshot(projectId: String): List<AgentTaskSnapshot> =
        tasks.values.filter { it.spec.projectId == projectId }.sortedBy { it.spec.id }

    private fun hasCycle(
        newSpecs: List<AgentTaskSpec>,
        allSpecs: Map<String, AgentTaskSpec>
    ): Boolean {
        val newIds = newSpecs.map { it.id }.toSet()
        val visiting = mutableSetOf<String>()
        val visited = mutableSetOf<String>()
        fun visit(id: String): Boolean {
            if (id in visiting) return true
            if (id in visited) return false
            visiting += id
            val spec = allSpecs[id] ?: return true
            for (dependency in spec.dependsOn) {
                if (dependency in newIds && visit(dependency)) return true
            }
            visiting -= id
            visited += id
            return false
        }
        return newIds.any { visit(it) }
    }
}
