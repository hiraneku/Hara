package id.hara.app;

import android.app.PendingIntent;
import android.content.Intent;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;
import androidx.annotation.RequiresApi;

/**
 * C3.36 · Android Quick Settings Tile — Tangkap Cepat Hara.
 * Memungkinkan pengguna membuka Smart Inbox Tangkap Cepat langsung dari
 * panel Quick Settings Android tanpa membuka aplikasi secara penuh terlebih dahulu.
 */
@RequiresApi(api = Build.VERSION_CODES.N)
public class QuickCaptureTileService extends TileService {
    @Override
    public void onStartListening() {
        super.onStartListening();
        Tile tile = getQsTile();
        if (tile != null) {
            tile.setLabel("Tangkap Cepat");
            tile.setState(Tile.STATE_INACTIVE);
            tile.updateTile();
        }
    }

    @Override
    public void onClick() {
        super.onClick();
        Intent intent = new Intent(this, MainActivity.class);
        intent.setAction("id.hara.app.ACTION_QUICK_CAPTURE");
        intent.putExtra("hara_aksi", "tangkap");
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);

        if (Build.VERSION.SDK_INT >= 34) {
            PendingIntent pi = PendingIntent.getActivity(
                this,
                3361,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            startActivityAndCollapse(pi);
        } else {
            @SuppressWarnings("deprecation")
            Runnable launch = () -> startActivityAndCollapse(intent);
            launch.run();
        }
    }
}
