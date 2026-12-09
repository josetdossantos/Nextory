package com.nexora.ninjashobu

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
class NinjaShobuInstrumentedTest {
    @Test
    fun standaloneGameLaunchesWithLocalWebView() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        assertEquals("com.nexora.ninjashobu", context.packageName)
        val scenario = ActivityScenario.launch(MainActivity::class.java)
        try {
            InstrumentationRegistry.getInstrumentation().waitForIdleSync()
            scenario.onActivity { activity ->
                val content = activity.findViewById<ViewGroup>(android.R.id.content)
                assertTrue("Game Activity should render content", content.childCount > 0)
                assertTrue("Game surface should be a WebView", content.getChildAt(0) is WebView)
            }
        } finally {
            scenario.close()
        }
    }
}
