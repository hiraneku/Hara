package id.hara.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import org.json.JSONObject;

/**
 * Android Home Screen Widget — Sahabat Hara & Ringkasan Harian (Tanya Kilat + Jurnal).
 */
public class CompanionBriefWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        updateWidgets(context, appWidgetManager, appWidgetIds);
    }

    public static void updateWidgets(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        JSONObject snap = HaraWidgetStore.readSnapshot(context);
        String nama = snap.optString("sahabatNama", "Hara");
        String fase = snap.optString("ringkasFase", "Ringkasan");
        String sapa = snap.optString("sahabatSapa", "Siap menemanimu menata hari ini dengan tenang.");

        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_companion_brief);
            views.setTextViewText(R.id.wc_nama, "✦ " + nama);
            views.setTextViewText(R.id.wc_fase, fase);
            views.setTextViewText(R.id.wc_sapa, sapa);

            views.setOnClickPendingIntent(R.id.wc_root, buatIntentAksi(context, "asisten", 3411));
            views.setOnClickPendingIntent(R.id.wc_btn_tanya, buatIntentAksi(context, "asisten", 3412));
            views.setOnClickPendingIntent(R.id.wc_btn_jurnal, buatIntentAksi(context, "jurnal", 3413));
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
