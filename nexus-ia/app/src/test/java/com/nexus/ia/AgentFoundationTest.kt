package com.nexus.ia

import org.junit.Assert.*
import org.junit.Test

class AgentFoundationTest {
    private fun registry(): AgentRegistry = AgentRegistry().apply {
        assertTrue(register(AgentDescriptor(
            id = "researcher.local",
            role = AgentRole.RESEARCHER,
            version = "0.1.0",
            capabilities = setOf(AgentCapability.RESEARCH),
            inputSchema = "research.input.v1",
            outputSchema = "research.output.v1"
        )))
        assertTrue(register(AgentDescriptor(
            id = "qa.local",
            role = AgentRole.QA,
            version = "0.1.0",
            capabilities = setOf(AgentCapability.RUN_LOCAL_TESTS),
            inputSchema = "qa.input.v1",
            outputSchema = "qa.output.v1"
        )))
    }

    @Test fun foundationRegistersSevenOfflineRoles() {
        val registry = AgentRegistry.foundationDefaults()
        assertEquals(7, registry.list().size)
        assertTrue(registry.supports("researcher.local", AgentCapability.RESEARCH))
        assertTrue(registry.supports("qa.local", AgentCapability.RUN_LOCAL_TESTS))
        assertTrue(registry.supports("coordinator.local", AgentCapability.COORDINATE))
        assertTrue(registry.list().all { it.trust == AgentTrust.LOCAL_DETERMINISTIC })
    }

    @Test fun registryRejectsDuplicateIdsAndUnknownCapabilities() {
        val registry = registry()
        assertFalse(registry.register(AgentDescriptor(
            id = "researcher.local",
            role = AgentRole.RESEARCHER,
            version = "0.1.0",
            capabilities = setOf(AgentCapability.RESEARCH),
            inputSchema = "in",
            outputSchema = "out"
        )))
        assertFalse(registry.supports("missing", AgentCapability.RESEARCH))
    }

    @Test fun tasksBecomeReadyOnlyAfterDependenciesSucceed() {
        val registry = registry()
        val tasks = TaskOrchestrator()
        assertTrue(tasks.enqueueAll(listOf(
            AgentTaskSpec("02-test", "nexus", "qa.local", AgentCapability.RUN_LOCAL_TESTS, setOf("01-research")),
            AgentTaskSpec("01-research", "nexus", "researcher.local", AgentCapability.RESEARCH)
        )))
        assertEquals(listOf("01-research"), tasks.readyTasks("nexus").map { it.spec.id })
        assertFalse(tasks.start("02-test", "nexus", registry))
        assertTrue(tasks.start("01-research", "nexus", registry))
        assertTrue(tasks.complete("01-research", "nexus", true, "Evidence collected"))
        assertEquals(listOf("02-test"), tasks.readyTasks("nexus").map { it.spec.id })
        assertTrue(tasks.start("02-test", "nexus", registry))
        assertTrue(tasks.complete("02-test", "nexus", true, "Tests completed"))
    }

    @Test fun projectIsolationAndCapabilityChecksAreEnforced() {
        val registry = registry()
        val tasks = TaskOrchestrator()
        assertTrue(tasks.enqueueAll(listOf(
            AgentTaskSpec("task-a", "project-a", "researcher.local", AgentCapability.RESEARCH),
            AgentTaskSpec("task-b", "project-b", "researcher.local", AgentCapability.RESEARCH)
        )))
        assertFalse(tasks.start("task-a", "project-b", registry))
        assertFalse(tasks.start("task-a", "project-a", AgentRegistry()))
        assertEquals(1, tasks.snapshot("project-a").size)
        assertEquals(1, tasks.snapshot("project-b").size)
    }

    @Test fun cyclicAndCrossProjectDependenciesAreRejectedAtomically() {
        val tasks = TaskOrchestrator()
        assertFalse(tasks.enqueueAll(listOf(
            AgentTaskSpec("a", "project-a", "researcher.local", AgentCapability.RESEARCH, setOf("b")),
            AgentTaskSpec("b", "project-a", "researcher.local", AgentCapability.RESEARCH, setOf("a"))
        )))
        assertFalse(tasks.enqueueAll(listOf(
            AgentTaskSpec("left", "project-a", "researcher.local", AgentCapability.RESEARCH),
            AgentTaskSpec("right", "project-b", "researcher.local", AgentCapability.RESEARCH, setOf("left"))
        )))
        assertTrue(tasks.snapshot("project-a").isEmpty())
    }

    @Test fun cancellationIsTerminalAndDoesNotExecuteTheTask() {
        val tasks = TaskOrchestrator()
        assertTrue(tasks.enqueueAll(listOf(
            AgentTaskSpec("cancel-me", "nexus", "researcher.local", AgentCapability.RESEARCH)
        )))
        assertTrue(tasks.cancel("cancel-me", "nexus"))
        assertFalse(tasks.cancel("cancel-me", "nexus"))
        assertTrue(tasks.readyTasks("nexus").isEmpty())
        assertEquals(TaskState.CANCELLED, tasks.snapshot("nexus").single().state)
    }
}
