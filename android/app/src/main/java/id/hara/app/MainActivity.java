package id.hara.app;

import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.view.ActionMode;
import android.view.Menu;
import android.view.MenuItem;
import android.view.SubMenu;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import java.util.LinkedHashMap;
import java.util.Map;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final int MENU_HARA = 0x484152;
    private static final Map<String, String> SELECTION_ACTIONS = new LinkedHashMap<>();
    static {
        SELECTION_ACTIONS.put("Tebal", "b");
        SELECTION_ACTIONS.put("Miring", "i");
        SELECTION_ACTIONS.put("Garis bawah", "u");
        SELECTION_ACTIONS.put("Coret", "strike");
        SELECTION_ACTIONS.put("Sorot", "hl");
        SELECTION_ACTIONS.put("Kode inline", "icode");
        SELECTION_ACTIONS.put("Warna teks", "warna");
        SELECTION_ACTIONS.put("Tautan web", "link");
        SELECTION_ACTIONS.put("Tape", "tape");
        SELECTION_ACTIONS.put("Jadikan kartu", "kartu");
        SELECTION_ACTIONS.put("Ubah struktur teks", "struktur");
        SELECTION_ACTIONS.put("Hapus format", "clear");
    }

    private volatile boolean selectionInsideHaraEditor = false;
    private volatile String pendingShareJson = null;
    private ActionMode haraSelectionMode;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AudioLibraryPlugin.class);
        registerPlugin(MusicControlsPlugin.class);
        super.onCreate(savedInstanceState);
        Bridge bridge = getBridge();
        if (bridge != null && bridge.getWebView() != null) {
            WebView webView = bridge.getWebView();
            /* Hilangkan glow overscroll dan scrollbar kaku bawaan WebView agar
               gulir terasa bersih dan konsisten dengan animasi UI Hara. */
            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
            webView.setVerticalScrollBarEnabled(false);
            webView.setHorizontalScrollBarEnabled(false);
            /* Bridge terbatasi: status seleksi teks, pengambilan share ACTION_SEND,
               dan cetak PDF native via Android PrintManager. */
            webView.addJavascriptInterface(new HaraSelectionBridge(), "HaraNative");
        }
        tanganiIntentShare(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        tanganiIntentShare(intent);
    }

    private void tanganiIntentShare(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        String type = intent.getType();
        if (!Intent.ACTION_SEND.equals(action) || type == null || !type.startsWith("text/")) return;
        String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        String subject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
        if ((text == null || text.trim().isEmpty()) && (subject == null || subject.trim().isEmpty())) return;
        try {
            JSONObject obj = new JSONObject();
            obj.put("title", subject == null ? "" : subject.trim());
            obj.put("text", text == null ? "" : text.trim());
            String json = obj.toString();
            pendingShareJson = json;
            kirimShareKeWebView(json);
        } catch (Exception ignored) {
            /* abaikan intent malformed */
        }
    }

    private void kirimShareKeWebView(String json) {
        Bridge bridge = getBridge();
        WebView webView = bridge == null ? null : bridge.getWebView();
        if (webView == null) return;
        String quoted = JSONObject.quote(json);
        webView.post(() -> webView.evaluateJavascript(
            "(function(){try{var d=JSON.parse(" + quoted + ");" +
            "window.__haraAndroidShareQueue=window.__haraAndroidShareQueue||[];" +
            "window.__haraAndroidShareQueue.push(d);" +
            "window.dispatchEvent(new CustomEvent('hara:android-share',{detail:d}));}catch(e){}})()",
            null
        ));
    }

    private final class HaraSelectionBridge {
        @JavascriptInterface
        public void setTextSelectionActive(boolean active) {
            selectionInsideHaraEditor = active;
        }

        @JavascriptInterface
        public String consumePendingShare() {
            String out = pendingShareJson;
            pendingShareJson = null;
            return out == null ? "" : out;
        }

        @JavascriptInterface
        public boolean printNotePdf(String jobTitle) {
            final String nama = (jobTitle == null || jobTitle.trim().isEmpty()) ? "Catatan Hara" : jobTitle.trim();
            runOnUiThread(() -> {
                Bridge bridge = getBridge();
                WebView webView = bridge == null ? null : bridge.getWebView();
                if (webView == null) return;
                PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                if (pm == null) return;
                PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(nama);
                pm.print(nama, adapter, new PrintAttributes.Builder().build());
            });
            return true;
        }
    }

    @Override
    public void onActionModeStarted(ActionMode mode) {
        super.onActionModeStarted(mode);
        if (!selectionInsideHaraEditor || mode == null || mode == haraSelectionMode) return;
        Bridge bridge = getBridge();
        WebView webView = bridge == null ? null : bridge.getWebView();
        if (webView == null) return;

        haraSelectionMode = mode;
        /* Menu native asal sengaja tidak dibersihkan: Copy, Select all, Share,
           Search/Translate, dan tindakan sistem dari WebView tetap tersedia.
           Aksi Hara dimasukkan dalam satu submenu native—bukan toolbar DOM kedua. */
        SubMenu hara = mode.getMenu().addSubMenu(Menu.NONE, MENU_HARA, Menu.NONE, "Hara");
        for (Map.Entry<String, String> action : SELECTION_ACTIONS.entrySet()) {
            final String namaAksi = action.getValue();
            hara.add(Menu.NONE, MENU_HARA + hara.size() + 1, Menu.NONE, action.getKey())
                .setOnMenuItemClickListener(item -> {
                    jalankanAksiSeleksi(mode, webView, namaAksi);
                    return true;
                });
        }
        webView.evaluateJavascript(
            "window.haraSetNativeSelectionToolbar && window.haraSetNativeSelectionToolbar(true)",
            null
        );
    }

    private void jalankanAksiSeleksi(ActionMode mode, WebView webView, String action) {
        /* `action` hanya berasal dari konstanta di atas; tidak ada teks note
           atau input halaman yang disisipkan ke JavaScript. */
        webView.evaluateJavascript(
            "window.haraNativeSelectionAction && window.haraNativeSelectionAction('" + action + "')",
            result -> {
                if (haraSelectionMode == mode) mode.finish();
            }
        );
    }

    @Override
    public void onActionModeFinished(ActionMode mode) {
        if (mode == haraSelectionMode) {
            haraSelectionMode = null;
            selectionInsideHaraEditor = false;
            Bridge bridge = getBridge();
            WebView webView = bridge == null ? null : bridge.getWebView();
            if (webView != null) {
                webView.evaluateJavascript(
                    "window.haraSetNativeSelectionToolbar && window.haraSetNativeSelectionToolbar(false)",
                    null
                );
            }
        }
        super.onActionModeFinished(mode);
    }
}
