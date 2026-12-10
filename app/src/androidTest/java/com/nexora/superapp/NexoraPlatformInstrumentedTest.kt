package com.nexora.superapp

import android.view.ViewGroup
import android.webkit.WebView
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NexoraPlatformInstrumentedTest {
    @Test
    fun mainActivityLaunchesWithLocalWebView() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        assertEquals("com.nexora.superapp", context.packageName)

        val scenario = ActivityScenario.launch(MainActivity::class.java)
        try {
            InstrumentationRegistry.getInstrumentation().waitForIdleSync()
            scenario.onActivity { activity ->
                val content = activity.findViewById<ViewGroup>(android.R.id.content)
                assertTrue("Activity should render a content view", content.childCount > 0)
                assertTrue(
                    "NEXORA main surface should be an Android WebView",
                    content.getChildAt(0) is WebView
                )
            }
        } finally {
            scenario.close()
        }
    }
}
