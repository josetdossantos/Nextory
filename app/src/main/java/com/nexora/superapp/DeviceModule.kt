package com.nexora.superapp

import android.app.Activity
import android.content.Context
import android.os.BatteryManager
import android.os.Build
import android.os.StatFs
import org.json.JSONObject

class DeviceModule(private val activity: Activity, private val permissions: PermissionManager) {
    fun snapshot(): String {
        permissions.audit("device", "read_basic_status")
        val battery = activity.getSystemService(Context.BATTERY_SERVICE) as BatteryManager
        val level = battery.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY)
        val stat = StatFs(activity.filesDir.absolutePath)
        val free = stat.availableBytes / (1024L * 1024L)
        val total = stat.totalBytes / (1024L * 1024L)
        return JSONObject().apply {
            put("manufacturer", Build.MANUFACTURER)
            put("model", Build.MODEL)
            put("android", Build.VERSION.RELEASE)
            put("sdk", Build.VERSION.SDK_INT)
            put("batteryPercent", if (level in 0..100) level else JSONObject.NULL)
            put("appStorageFreeMb", free)
            put("appStorageTotalMb", total)
        }.toString()
    }
}
