package id.hara.app;

import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.view.ActionMode;
import android.view.Menu;
import android.view.MenuInflater;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.PopupMenu;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private volatile boolean editorCatatanAktif = false;
    private volatile boolean selectionInsideHaraEditor = false;
    private volatile String pendingShareJson = null;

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
            /* Bridge terbatasi: status editor/seleksi teks, pengambilan share ACTION_SEND,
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

    private boolean harusSembunyikanMenuSistem() {
        return editorCatatanAktif || selectionInsideHaraEditor;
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
        public void setEditorActive(boolean active) {
            editorCatatanAktif = active;
            if (!active) selectionInsideHaraEditor = false;
        }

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

    /* Di editor catatan (mode tulis), tangani ActionMode dengan SilentActionMode
       sehingga DecorView Android tidak membuat FloatingToolbar bawaan HP
       (Potong, Salin, Tempel, Pilih Semua, dll.) yang menimpa #teks-bar Hara,
       sementara gagang seleksi teks WebView tetap aktif. */
    @Override
    public ActionMode onWindowStartingActionMode(ActionMode.Callback callback) {
        if (harusSembunyikanMenuSistem() && callback != null) {
            return buatSilentActionMode(callback, ActionMode.TYPE_PRIMARY);
        }
        return super.onWindowStartingActionMode(callback);
    }

    @Override
    public ActionMode onWindowStartingActionMode(ActionMode.Callback callback, int type) {
        if (harusSembunyikanMenuSistem() && callback != null) {
            return buatSilentActionMode(callback, type);
        }
        return super.onWindowStartingActionMode(callback, type);
    }

    @Override
    public void onActionModeStarted(ActionMode mode) {
        super.onActionModeStarted(mode);
        if (harusSembunyikanMenuSistem() && mode != null && mode.getMenu() != null) {
            mode.getMenu().clear();
        }
    }

    private ActionMode buatSilentActionMode(ActionMode.Callback callback, int type) {
        View anchor = getWindow() != null ? getWindow().getDecorView() : null;
        if (anchor == null) return null;
        SilentActionMode mode = new SilentActionMode(this, anchor, callback, type);
        if (callback.onCreateActionMode(mode, mode.getMenu())) {
            mode.getMenu().clear();
            return mode;
        }
        return null;
    }

    /* ActionMode tanpa UI sistem: menjaga siklus hidup seleksi WebView
       (onCreateActionMode / onDestroyActionMode) tanpa menampilkan popup bawaan OS. */
    private static final class SilentActionMode extends ActionMode {
        private final Context context;
        private final ActionMode.Callback callback;
        private final Menu menu;
        private boolean finished = false;
        private CharSequence title;
        private CharSequence subtitle;
        private View customView;

        SilentActionMode(Context context, View anchor, ActionMode.Callback callback, int type) {
            this.context = context;
            this.callback = callback;
            this.menu = new PopupMenu(context, anchor).getMenu();
            if (Build.VERSION.SDK_INT >= 23) {
                setType(type);
            }
        }

        @Override
        public void setTitle(CharSequence title) {
            this.title = title;
        }

        @Override
        public void setTitle(int resId) {
            this.title = resId == 0 ? null : context.getString(resId);
        }

        @Override
        public void setSubtitle(CharSequence subtitle) {
            this.subtitle = subtitle;
        }

        @Override
        public void setSubtitle(int resId) {
            this.subtitle = resId == 0 ? null : context.getString(resId);
        }

        @Override
        public void setCustomView(View view) {
            this.customView = view;
        }

        @Override
        public void invalidate() {
            menu.clear();
        }

        @Override
        public void finish() {
            if (finished) return;
            finished = true;
            menu.clear();
            callback.onDestroyActionMode(this);
        }

        @Override
        public Menu getMenu() {
            return menu;
        }

        @Override
        public CharSequence getTitle() {
            return title;
        }

        @Override
        public CharSequence getSubtitle() {
            return subtitle;
        }

        @Override
        public View getCustomView() {
            return customView;
        }

        @Override
        public MenuInflater getMenuInflater() {
            return new MenuInflater(context);
        }
    }
}
