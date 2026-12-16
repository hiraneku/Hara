package id.hara.app;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.ActionMode;
import android.view.Menu;
import android.view.MenuInflater;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import android.widget.PopupMenu;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private volatile boolean editorCatatanAktif = false;
    private volatile boolean selectionInsideHaraEditor = false;
    private volatile String pendingShareJson = null;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AudioLibraryPlugin.class);
        registerPlugin(MusicControlsPlugin.class);
        registerPlugin(LocalLlmPlugin.class);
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
               cetak PDF native, simpan berkas MediaStore, & keluar aplikasi terkendali. */
            webView.addJavascriptInterface(new HaraSelectionBridge(), "HaraNative");
        }
        pasangPenanganTombolKembali();
        tanganiIntentShare(getIntent());
        tanganiIntentAksiCepat(getIntent());
    }

    /* Tangani tombol Back fisik & gestur geser tepi Android (termasuk Android 13+ Predictive Back):
       teruskan ke router Hara agar menutup dialog/kembali ke layar sebelumnya,
       bukan langsung menutup APK. */
    private void pasangPenanganTombolKembali() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                Bridge bridge = getBridge();
                WebView webView = bridge == null ? null : bridge.getWebView();
                if (webView == null) {
                    moveTaskToBack(true);
                    return;
                }
                webView.evaluateJavascript(
                    "(function(){try{if(typeof window.__haraHandleHardwareBack==='function'){var r=window.__haraHandleHardwareBack();return (r&&r.ditangani)?'handled':'exit';}}catch(e){}return 'fallback';})()",
                    value -> {
                        if ("\"exit\"".equals(value)) {
                            moveTaskToBack(true);
                        } else if ("\"fallback\"".equals(value)) {
                            if (webView.canGoBack()) {
                                webView.goBack();
                            } else {
                                moveTaskToBack(true);
                            }
                        }
                    }
                );
            }
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        tanganiIntentShare(intent);
        tanganiIntentAksiCepat(intent);
    }

    private void tanganiIntentAksiCepat(Intent intent) {
        if (intent == null) return;
        String aksi = intent.getStringExtra("hara_aksi");
        if (aksi == null || aksi.trim().isEmpty()) return;
        String teks = intent.getStringExtra("hara_teks");
        Bridge bridge = getBridge();
        WebView webView = bridge == null ? null : bridge.getWebView();
        if (webView == null) return;
        String quoted = JSONObject.quote(aksi.trim());
        String quotedTeks = JSONObject.quote(teks == null ? "" : teks.trim());
        webView.post(() -> webView.evaluateJavascript(
            "(function(){try{var a=" + quoted + ",t=" + quotedTeks + ";" +
            "window.__haraPendingAksiCepat=a;" +
            "if(t)window.__haraPendingAksiTeks=t;" +
            "window.dispatchEvent(new CustomEvent('hara:aksi-cepat',{detail:{aksi:a,teks:t}}));}catch(e){}})()",
            null
        ));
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

        /* Papan Klip: baca clipboard HANYA saat dipanggil dari aksi pengguna di
           WebView yang sedang foreground. Android 10+ membatasi akses clipboard
           latar belakang; Hara tidak mencoba mengakalinya. */
        @JavascriptInterface
        public String readClipboardText() {
            FutureTask<String> task = new FutureTask<>(() -> {
                try {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm == null || !cm.hasPrimaryClip()) return "";
                    ClipData clip = cm.getPrimaryClip();
                    if (clip == null || clip.getItemCount() == 0) return "";
                    CharSequence text = clip.getItemAt(0).coerceToText(getApplicationContext());
                    return text == null ? "" : text.toString();
                } catch (Exception e) {
                    return "";
                }
            });
            try {
                runOnUiThread(task);
                return task.get(1500, TimeUnit.MILLISECONDS);
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean writeClipboardText(String text) {
            final String isi = text == null ? "" : text;
            FutureTask<Boolean> task = new FutureTask<>(() -> {
                try {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm == null) return false;
                    cm.setPrimaryClip(ClipData.newPlainText("Hara", isi));
                    return true;
                } catch (Exception e) {
                    return false;
                }
            });
            try {
                runOnUiThread(task);
                return task.get(1500, TimeUnit.MILLISECONDS);
            } catch (Exception e) {
                return false;
            }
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

        @JavascriptInterface
        public void exitApp() {
            runOnUiThread(() -> moveTaskToBack(true));
        }

        /* Simpan berkas dari WebView langsung ke Galeri (Pictures/Hara) untuk gambar
           atau Download/Hara untuk berkas lain memakai Scoped Storage MediaStore (tanpa izin ekstra di Android 10+). */
        @JavascriptInterface
        public String saveFileToDownloads(String fileName, String mimeType, String base64Data) {
            try {
                if (base64Data == null || base64Data.isEmpty()) return "";
                String aman = (fileName == null ? "berkas-hara" : fileName)
                    .replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", "-")
                    .trim();
                if (aman.isEmpty()) aman = "berkas-hara";
                String mime = (mimeType == null || mimeType.trim().isEmpty())
                    ? "application/octet-stream"
                    : mimeType.trim();
                byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
                if (bytes == null || bytes.length == 0) return "";

                boolean adalahGambar = mime.startsWith("image/");
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentResolver resolver = getContentResolver();
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.MediaColumns.DISPLAY_NAME, aman);
                    values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    String folder = adalahGambar
                        ? (Environment.DIRECTORY_PICTURES + "/Hara")
                        : (Environment.DIRECTORY_DOWNLOADS + "/Hara");
                    values.put(MediaStore.MediaColumns.RELATIVE_PATH, folder);
                    values.put(MediaStore.MediaColumns.IS_PENDING, 1);

                    Uri koleksi = adalahGambar
                        ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                        : MediaStore.Downloads.EXTERNAL_CONTENT_URI;
                    Uri target = resolver.insert(koleksi, values);
                    if (target == null) return "";
                    try (OutputStream os = resolver.openOutputStream(target)) {
                        if (os == null) return "";
                        os.write(bytes);
                        os.flush();
                    }
                    values.clear();
                    values.put(MediaStore.MediaColumns.IS_PENDING, 0);
                    resolver.update(target, values, null, null);
                    return folder + "/" + aman;
                } else {
                    File base = Environment.getExternalStoragePublicDirectory(
                        adalahGambar ? Environment.DIRECTORY_PICTURES : Environment.DIRECTORY_DOWNLOADS
                    );
                    File dir = new File(base, "Hara");
                    if (!dir.exists()) dir.mkdirs();
                    File out = new File(dir, aman);
                    try (FileOutputStream fos = new FileOutputStream(out)) {
                        fos.write(bytes);
                        fos.flush();
                    }
                    return out.getAbsolutePath();
                }
            } catch (Exception e) {
                return "";
            }
        }

        /**
         * Fase D: Sinkronisasi snapshot data Beranda (Top 3 Fokus, Agenda, Sahabat Hara)
         * ke Android Home Screen Widgets secara lokal tanpa internet.
         */
        @JavascriptInterface
        public boolean syncHomeWidgets(String json) {
            return HaraWidgetStore.saveAndRefresh(getApplicationContext(), json);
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
