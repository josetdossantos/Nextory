package com.nexora.superapp

import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

class AppModule(private val activity: Activity, private val permissions: PermissionManager) {
    @Suppress("DEPRECATION")
    fun launcherApps(): String = permissions.track("apps", "list_launcher_apps") {
        val intent = Intent(Intent.ACTION_MAIN, null).addCategory(Intent.CATEGORY_LAUNCHER)
        val pm = activity.packageManager
        val results = if (Build.VERSION.SDK_INT >= 33)
            pm.queryIntentActivities(intent, PackageManager.ResolveInfoFlags.of(0))
        else pm.queryIntentActivities(intent, 0)
        val array = JSONArray()
        results.sortedBy { it.loadLabel(pm).toString().lowercase() }.forEach { info ->
            val item = JSONObject()
            item.put("name", info.loadLabel(pm).toString())
            item.put("package", info.activityInfo.packageName)
            array.put(item)
        }
        permissions.audit("apps", "launcher_apps_count_${results.size}")
        array.toString()
    }
}
