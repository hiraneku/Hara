package id.hara.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

/**
 * C3.36 · Android Home Screen Widget — Tangkap Cepat & Catatan Baru Hara.
 */
public class QuickCaptureWidgetProvider extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_quick_capture);

            Intent iTangkap = new Intent(context, MainActivity.class);
            iTangkap.setAction("id.hara.app.ACTION_QUICK_CAPTURE");
            iTangkap.putExtra("hara_aksi", "tangkap");
            iTangkap.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent piTangkap = PendingIntent.getActivity(
                context,
                3362,
                iTangkap,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            views.setOnClickPendingIntent(R.id.widget_btn_tangkap, piTangkap);

            Intent iBaru = new Intent(context, MainActivity.class);
            iBaru.setAction("id.hara.app.ACTION_NEW_NOTE");
            iBaru.putExtra("hara_aksi", "baru");
            iBaru.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent piBaru = PendingIntent.getActivity(
                context,
                3363,
                iBaru,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            views.setOnClickPendingIntent(R.id.widget_btn_baru, piBaru);

            appWidgetManager.updateAppWidget(appWidgetId, views);
        }
    }
}
