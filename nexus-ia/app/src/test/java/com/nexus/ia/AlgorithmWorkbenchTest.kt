package com.nexus.ia

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Test

class AlgorithmWorkbenchTest {
    @Test fun mergeSortOrdersValuesAndPreservesDuplicates() {
        assertArrayEquals(intArrayOf(-2, 1, 1, 3, 8), AlgorithmWorkbench.mergeSort(intArrayOf(3, 1, 8, -2, 1)))
    }
    @Test fun mergeSortHandlesEmptyAndSingleElementArrays() {
        assertArrayEquals(intArrayOf(), AlgorithmWorkbench.mergeSort(intArrayOf()))
        assertArrayEquals(intArrayOf(4), AlgorithmWorkbench.mergeSort(intArrayOf(4)))
    }
    @Test fun binarySearchFindsTargetAndReportsMissingValue() {
        assertEquals(3, AlgorithmWorkbench.binarySearch(intArrayOf(1, 3, 5, 7, 9), 7))
        assertEquals(-1, AlgorithmWorkbench.binarySearch(intArrayOf(1, 3, 5, 7, 9), 8))
    }
}
