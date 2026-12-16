package id.hara.app;

import android.app.PendingIntent;
import android.content.Intent;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;
import androidx.annotation.RequiresApi;

/**
 * Android Quick Settings Tile — Scan Dokumen Hara.
 * Membuka langsung layar Document Scanner dari panel Quick Settings.
 */
@RequiresApi(api = Build.VERSION_CODES.N)
public class DokumenScanTileService extends TileService {
    @Override
    public void onStartListening() {
        super.onStartListening();
        Tile tile = getQsTile();
        if (tile != null) {
            tile.setLabel("Scan Dokumen");
            tile.setState(Tile.STATE_INACTIVE);
            tile.updateTile();
        }
    }

    @Override
    public void onClick() {
        super.onClick();
        Intent intent = new Intent(this, MainActivity.class);
        intent.setAction("id.hara.app.ACTION_DOKUMEN_SCAN");
        intent.putExtra("hara_aksi", "dokumen-scan");
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);

        if (Build.VERSION.SDK_INT >= 34) {
            PendingIntent pi = PendingIntent.getActivity(
                this,
                3364,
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
