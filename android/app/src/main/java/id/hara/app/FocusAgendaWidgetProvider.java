package id.hara.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Android Home Screen Widget — Top 3 Fokus & Agenda Hari Ini Hara.
 */
public class FocusAgendaWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateWidgets(context, appWidgetManager, appWidgetIds);
    }

    public static void updateWidgets(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        JSONObject snap = HaraWidgetStore.readSnapshot(context);
        String badge = snap.optString("fokusBadge", "0/3");
        String agenda = snap.optString("agendaTeks", "Jadwal lengang hari ini");
        JSONArray fokusArr = snap.optJSONArray("fokus");

        int[] itemIds = new int[] { R.id.wf_item_1, R.id.wf_item_2, R.id.wf_item_3 };
        String[] fallback = new String[] {
            "○  Ketuk untuk isi Fokus #1",
            "○  Fokus #2",
            "○  Fokus #3"
        };

        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_focus_agenda);
            views.setTextViewText(R.id.wf_badge, badge);
            views.setTextViewText(R.id.wf_agenda, "📅 " + agenda);

            for (int i = 0; i < 3; i++) {
                String line = fallback[i];
                if (fokusArr != null && i < fokusArr.length()) {
                    JSONObject it = fokusArr.optJSONObject(i);
                    if (it != null) {
                        String t = it.optString("teks", "").trim();
                        boolean done = it.optBoolean("selesai", false);
                        if (!t.isEmpty()) {
                            line = (done ? "✓  " : "○  ") + t;
                        }
                    }
                }
                views.setTextViewText(itemIds[i], line);
            }

            views.setOnClickPendingIntent(R.id.wf_root, buatIntentAksi(context, "fokus", 3401));
            views.setOnClickPendingIntent(R.id.wf_agenda, buatIntentAksi(context, "kalender", 3402));
            appWidgetManager.updateAppWidget(appWidgetId, views);
        }
    }

    private static PendingIntent buatIntentAksi(Context context, String aksi, int reqCode) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setAction("id.hara.app.ACTION_WIDGET_" + aksi.toUpperCase());
        intent.putExtra("hara_aksi", aksi);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(
            context,
            reqCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }
}
