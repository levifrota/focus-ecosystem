package app.focus.blocker

import android.app.AppOpsManager
import android.app.NotificationManager
import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.os.Process
import android.provider.Settings
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONObject

@CapacitorPlugin(name = "FocusBlocker")
class FocusBlockerPlugin : Plugin() {

    @PluginMethod
    fun getPermissionStatus(call: PluginCall) {
        call.resolve(
            JSObject()
                .put("usageAccess", hasUsageAccess())
                .put("accessibility", isAccessibilityEnabled())
                .put("overlay", Settings.canDrawOverlays(context))
                .put("notifications", context.getSystemService(NotificationManager::class.java).areNotificationsEnabled())
                .put("batteryOptimization", isIgnoringBatteryOptimizations()),
        )
    }

    @PluginMethod
    fun requestPermission(call: PluginCall) {
        val intent = when (call.getString("kind")) {
            "usageAccess" -> Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)
            "accessibility" -> Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
            "overlay" -> Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${context.packageName}"))
            "notifications" -> Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
            "batteryOptimization" -> Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
            // Android 13+ keeps accessibility behind "Allow restricted settings" for sideloaded apps, found here.
            "appInfo" -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
            else -> return call.reject("Unknown permission kind")
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun listInstalledApps(call: PluginCall) {
        val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val pm = context.packageManager
        val apps = pm.queryIntentActivities(launcher, 0)
            .map { it.activityInfo.packageName to it.loadLabel(pm).toString() }
            .filter { (packageName, _) -> packageName != context.packageName }
            .distinctBy { it.first }
            .sortedBy { it.second.lowercase() }

        val list = JSArray()
        apps.forEach { (packageName, label) ->
            list.put(JSObject().put("packageName", packageName).put("label", label))
        }
        call.resolve(JSObject().put("apps", list))
    }

    @PluginMethod
    fun getMindfulApps(call: PluginCall) {
        call.resolve(JSObject().put("packages", JSArray(PolicyStore(context).mindfulApps.toList())))
    }

    @PluginMethod
    fun setMindfulApps(call: PluginCall) {
        PolicyStore(context).mindfulApps = packagesOf(call)
        call.resolve()
    }

    @PluginMethod
    fun getLockAllowedApps(call: PluginCall) {
        call.resolve(JSObject().put("packages", JSArray(PolicyStore(context).lockAllowedApps.toList())))
    }

    @PluginMethod
    fun setLockAllowedApps(call: PluginCall) {
        PolicyStore(context).lockAllowedApps = packagesOf(call)
        call.resolve()
    }

    private fun packagesOf(call: PluginCall): Set<String> {
        val array = call.getArray("packages") ?: JSArray()
        return (0 until array.length()).mapNotNull { array.optString(it).ifEmpty { null } }.toSet()
    }

    @PluginMethod
    fun setUiConfig(call: PluginCall) {
        UiConfigStore(context).save(JSONObject(call.data.toString()))
        call.resolve()
    }

    @PluginMethod
    fun startEnforcement(call: PluginCall) {
        PolicyStore(context).enforcementEnabled = true
        FocusForegroundService.start(context)
        call.resolve()
    }

    @PluginMethod
    fun stopEnforcement(call: PluginCall) {
        PolicyStore(context).enforcementEnabled = false
        FocusForegroundService.stop(context)
        call.resolve()
    }

    @PluginMethod
    fun getStatus(call: PluginCall) {
        val signedIn = runCatching {
            com.google.firebase.auth.FirebaseAuth.getInstance().currentUser != null
        }.getOrDefault(false)
        call.resolve(
            JSObject()
                .put("running", FocusForegroundService.running)
                .put("accessibilityConnected", FocusRuntime.accessibilityConnected)
                .put("signedIn", signedIn),
        )
    }

    private fun hasUsageAccess(): Boolean {
        val ops = context.getSystemService(AppOpsManager::class.java)
        val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
        } else {
            @Suppress("DEPRECATION")
            ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
        }
        return mode == AppOpsManager.MODE_ALLOWED
    }

    private fun isAccessibilityEnabled(): Boolean {
        val enabled = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES)
            ?: return false
        val component = ComponentName(context, FocusAccessibilityService::class.java)
        return enabled.split(':').any {
            it.equals(component.flattenToString(), ignoreCase = true) ||
                it.equals(component.flattenToShortString(), ignoreCase = true)
        }
    }

    private fun isIgnoringBatteryOptimizations(): Boolean =
        context.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(context.packageName)
}
