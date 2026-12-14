package id.hara.app;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONObject;

/**
 * Penyimpanan lokal bersama (SharedPreferences) untuk seluruh Android Home Screen Widget Hara.
 * Disinkronkan dari WebView lewat window.HaraNative.syncHomeWidgets(json).
 */
public final class HaraWidgetStore {
    private static final String PREFS_NAME = "hara_home_widgets_v1";
    private static final String KEY_JSON = "snapshot_json";
    private static final int MAX_BYTES = 8192;

    private HaraWidgetStore() {}

    public static boolean saveAndRefresh(Context context, String json) {
        if (context == null || json == null) return false;
        String trimmed = json.trim();
        if (trimmed.isEmpty() || trimmed.length() > MAX_BYTES) return false;
        try {
            // Validasi JSON valid sebelum disimpan
            new JSONObject(trimmed);
            SharedPreferences sp = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            sp.edit().putString(KEY_JSON, trimmed).apply();
            refreshAllWidgets(context);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    public static JSONObject readSnapshot(Context context) {
        if (context == null) return new JSONObject();
        try {
            SharedPreferences sp = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String raw = sp.getString(KEY_JSON, "");
            if (raw != null && !raw.isEmpty()) {
                return new JSONObject(raw);
            }
        } catch (Exception ignored) {}
        return new JSONObject();
    }

    public static void refreshAllWidgets(Context context) {
        if (context == null) return;
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(context);
            int[] focusIds = mgr.getAppWidgetIds(new ComponentName(context, FocusAgendaWidgetProvider.class));
            if (focusIds != null && focusIds.length > 0) {
                FocusAgendaWidgetProvider.updateWidgets(context, mgr, focusIds);
            }
            int[] compIds = mgr.getAppWidgetIds(new ComponentName(context, CompanionBriefWidgetProvider.class));
            if (compIds != null && compIds.length > 0) {
                CompanionBriefWidgetProvider.updateWidgets(context, mgr, compIds);
            }
        } catch (Exception ignored) {}
    }
}
