package com.nexus.ia

/**
 * Small deterministic algorithm examples used by the Foundation app.
 * These are educational local routines, not a general-purpose code execution engine.
 */
object AlgorithmWorkbench {
    fun binarySearch(sorted: IntArray, target: Int): Int {
        var low = 0
        var high = sorted.lastIndex
        while (low <= high) {
            val mid = low + (high - low) / 2
            when {
                sorted[mid] == target -> return mid
                sorted[mid] < target -> low = mid + 1
                else -> high = mid - 1
            }
        }
        return -1
    }

    fun mergeSort(values: IntArray): IntArray {
        if (values.size < 2) return values.copyOf()
        val middle = values.size / 2
        val left = mergeSort(values.copyOfRange(0, middle))
        val right = mergeSort(values.copyOfRange(middle, values.size))
        val result = IntArray(values.size)
        var i = 0
        var j = 0
        var k = 0
        while (i < left.size && j < right.size) {
            result[k++] = if (left[i] <= right[j]) left[i++] else right[j++]
        }
        while (i < left.size) result[k++] = left[i++]
        while (j < right.size) result[k++] = right[j++]
        return result
    }
}
