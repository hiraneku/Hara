package id.hara.app;

import android.app.Activity;
import android.app.ActivityManager;
import android.content.ComponentCallbacks2;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.StatFs;
import android.provider.OpenableColumns;
import android.speech.tts.TextToSpeech;
import android.util.Log;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.RandomAccessFile;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.URL;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Plugin Native Android untuk inferensi LLM offline (Qwen3.5 2B / Gemma 3 1B / Qwen3.5 4B)
 * menggunakan llama.cpp ARM64 NEON via JNI, lengkap dengan:
 * - Deteksi RAM perangkat & rekomendasi model aman
 * - Unduhan on-demand dengan HTTP Range Resume, jeda/batal, & verifikasi GGUF/SHA-256
 * - Impor berkas .gguf lokal lewat Storage Access Framework (SAF)
 * - Streaming token real-time ke WebView, tombol Stop instan, & auto-unload saat idle/low-RAM
 */
@CapacitorPlugin(name = "LocalLlm")
public final class LocalLlmPlugin extends Plugin {
    private static final String TAG = "HaraLocalLlm";
    private static final String MODELS_DIR = "llm-models";
    private static final long MIN_FREE_RAM_RESERVE_BYTES = 512L * 1024L * 1024L;

    private static volatile boolean nativeLibAvailable = false;

    static {
        try {
            System.loadLibrary("hara_llama");
            nativeLibAvailable = true;
        } catch (UnsatisfiedLinkError e) {
            nativeLibAvailable = false;
            Log.w(TAG, "libhara_llama.so tidak tersedia pada build ini: " + e.getMessage());
        }
    }

    private native void nativeInitBackend();
    private native boolean nativeLoadModel(String path, int nCtx, int nThreads);
    private native void nativeUnloadModel();
    private native boolean nativeIsLoaded();
    private native void nativeStop();
    private native void nativeClearKvCache();
    private native int nativeGetLastCacheReused();
    private native String nativeApplyChatTemplate(String[] roles, String[] contents, boolean addAssistant);
    private native int nativeGenerate(
        String prompt,
        int maxTokens,
        float temperature,
        float topP,
        float repeatPenalty,
        TokenCallback callback
    );

    public interface TokenCallback {
        void onTokenBytes(byte[] utf8Bytes);
    }

    private final ExecutorService llmExecutor = Executors.newSingleThreadExecutor();
    private final ExecutorService ioExecutor = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final AtomicBoolean downloadCancelled = new AtomicBoolean(false);
    private final AtomicBoolean generating = new AtomicBoolean(false);

    private volatile String activeModelFile = "";
    private volatile int activeCtxSize = 4096;
    private volatile long autoUnloadDelayMs = 5L * 60L * 1000L;
    private volatile TextToSpeech ttsEngine = null;
    private volatile boolean ttsReady = false;

    private final Runnable autoUnloadTask = () -> {
        if (!generating.get() && nativeLibAvailable && !activeModelFile.isEmpty()) {
            llmExecutor.execute(() -> {
                if (!generating.get() && nativeIsLoaded()) {
                    nativeUnloadModel();
                    activeModelFile = "";
                    JSObject ev = new JSObject();
                    ev.put("reason", "idle");
                    notifyListeners("llmModelUnloaded", ev);
                }
            });
        }
    };

    private final ComponentCallbacks2 memoryCallback = new ComponentCallbacks2() {
        @Override
        public void onTrimMemory(int level) {
            if (level >= ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW && !generating.get() && nativeLibAvailable) {
                llmExecutor.execute(() -> {
                    if (!generating.get() && nativeIsLoaded()) {
                        nativeUnloadModel();
                        activeModelFile = "";
                        JSObject ev = new JSObject();
                        ev.put("reason", "low_memory");
                        notifyListeners("llmModelUnloaded", ev);
                    }
                });
            }
        }

        @Override
        public void onConfigurationChanged(Configuration newConfig) {}

        @Override
        public void onLowMemory() {
            onTrimMemory(ComponentCallbacks2.TRIM_MEMORY_COMPLETE);
        }
    };

    @Override
    public void load() {
        super.load();
        Context ctx = getContext();
        if (ctx != null) {
            ctx.registerComponentCallbacks(memoryCallback);
        }
        if (nativeLibAvailable) {
            llmExecutor.execute(this::nativeInitBackend);
        }
    }

    @Override
    protected void handleOnDestroy() {
        super.handleOnDestroy();
        mainHandler.removeCallbacks(autoUnloadTask);
        Context ctx = getContext();
        if (ctx != null) {
            try {
                ctx.unregisterComponentCallbacks(memoryCallback);
            } catch (Exception ignored) {}
        }
        if (nativeLibAvailable) {
            try {
                nativeStop();
                nativeUnloadModel();
            } catch (Exception ignored) {}
        }
        if (ttsEngine != null) {
            try {
                ttsEngine.stop();
                ttsEngine.shutdown();
            } catch (Exception ignored) {}
            ttsEngine = null;
            ttsReady = false;
        }
        llmExecutor.shutdownNow();
        ioExecutor.shutdownNow();
    }

    private File getModelsDir() {
        File dir = new File(getContext().getFilesDir(), MODELS_DIR);
        if (!dir.exists()) {
            dir.mkdirs();
        }
        return dir;
    }

    private String sanitizeFileName(String raw) {
        if (raw == null) return "";
        String clean = raw.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (clean.contains("..")) clean = clean.replace("..", "_");
        return clean;
    }

    private boolean isValidGgufFile(File file) {
        if (file == null || !file.isFile() || file.length() < 64) return false;
        byte[] magic = new byte[4];
        try (FileInputStream fis = new FileInputStream(file)) {
            int r = fis.read(magic);
            return r == 4 && magic[0] == 'G' && magic[1] == 'G' && magic[2] == 'U' && magic[3] == 'F';
        } catch (Exception e) {
            return false;
        }
    }

    private void resetIdleTimer() {
        mainHandler.removeCallbacks(autoUnloadTask);
        if (autoUnloadDelayMs > 0) {
            mainHandler.postDelayed(autoUnloadTask, autoUnloadDelayMs);
        }
    }

    @PluginMethod
    public void getDeviceInfo(PluginCall call) {
        ActivityManager am = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
        ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
        long totalRam = 0;
        long availRam = 0;
        boolean lowMem = false;
        if (am != null) {
            am.getMemoryInfo(mi);
            totalRam = mi.totalMem;
            availRam = mi.availMem;
            lowMem = mi.lowMemory;
        }

        long freeStorage = 0;
        try {
            StatFs stat = new StatFs(getModelsDir().getAbsolutePath());
            freeStorage = stat.getAvailableBytes();
        } catch (Exception ignored) {}

        double totalRamGb = totalRam / (1024.0 * 1024.0 * 1024.0);
        String recommendedId = "gemma3-1b";
        if (totalRamGb >= 10.5) recommendedId = "qwen35-4b";
        else if (totalRamGb >= 6.0) recommendedId = "qwen35-2b";

        String abi = (Build.SUPPORTED_ABIS != null && Build.SUPPORTED_ABIS.length > 0)
            ? Build.SUPPORTED_ABIS[0]
            : "unknown";

        JSObject out = new JSObject();
        out.put("platform", "android");
        out.put("nativeAvailable", nativeLibAvailable);
        out.put("nativeEngineVersion", 3);
        out.put("nativeArchFlags", "arm64-v8a+dotprod+fp16+minp+kvexact");
        out.put("abi", abi);
        out.put("cpuCores", Runtime.getRuntime().availableProcessors());
        out.put("totalRamBytes", totalRam);
        out.put("availRamBytes", availRam);
        out.put("totalRamGb", Math.round(totalRamGb * 10.0) / 10.0);
        out.put("lowMemory", lowMem);
        out.put("freeStorageBytes", freeStorage);
        out.put("recommendedModelId", recommendedId);
        out.put("loadedModelFile", activeModelFile);
        out.put("loaded", nativeLibAvailable && !activeModelFile.isEmpty());
        call.resolve(out);
    }

    @PluginMethod
    public void listInstalledModels(PluginCall call) {
        File dir = getModelsDir();
        File[] files = dir.listFiles();
        JSArray arr = new JSArray();
        if (files != null) {
            for (File f : files) {
                if (!f.isFile()) continue;
                String name = f.getName();
                boolean isPart = name.endsWith(".gguf.part");
                boolean isGguf = name.endsWith(".gguf");
                if (!isGguf && !isPart) continue;
                JSObject item = new JSObject();
                item.put("fileName", isPart ? name.substring(0, name.length() - 5) : name);
                item.put("sizeBytes", f.length());
                item.put("partial", isPart);
                item.put("validGguf", isGguf && isValidGgufFile(f));
                item.put("loaded", isGguf && name.equals(activeModelFile));
                item.put("modified", f.lastModified());
                arr.put(item);
            }
        }
        JSObject out = new JSObject();
        out.put("models", arr);
        call.resolve(out);
    }

    @PluginMethod
    public void downloadModel(PluginCall call) {
        String id = call.getString("id", "");
        String urlStr = call.getString("url", "");
        String fileName = sanitizeFileName(call.getString("fileName", ""));
        String expectedSha = call.getString("expectedSha256", "");

        if (urlStr == null || !urlStr.startsWith("https://") || fileName.isEmpty() || !fileName.endsWith(".gguf")) {
            call.reject("URL HTTPS atau nama berkas .gguf tidak valid.");
            return;
        }

        downloadCancelled.set(false);
        ioExecutor.execute(() -> {
            File target = new File(getModelsDir(), fileName);
            File part = new File(getModelsDir(), fileName + ".part");
            HttpURLConnection conn = null;
            try {
                long existing = part.exists() ? part.length() : 0L;
                URL url = new URL(urlStr);
                conn = (HttpURLConnection) url.openConnection();
                conn.setConnectTimeout(20000);
                conn.setReadTimeout(30000);
                conn.setInstanceFollowRedirects(true);
                conn.setRequestProperty("User-Agent", "HaraAndroid/1.0");
                if (existing > 0) {
                    conn.setRequestProperty("Range", "bytes=" + existing + "-");
                }

                int code = conn.getResponseCode();
                boolean resumed = (code == HttpURLConnection.HTTP_PARTIAL && existing > 0);
                if (!resumed && code != HttpURLConnection.HTTP_OK) {
                    call.reject("Server menolak unduhan (HTTP " + code + ").");
                    return;
                }
                if (!resumed) {
                    existing = 0L;
                }

                long contentLen = conn.getContentLengthLong();
                long totalBytes = (contentLen > 0) ? (existing + contentLen) : -1L;

                try (InputStream in = new BufferedInputStream(conn.getInputStream());
                     RandomAccessFile raf = new RandomAccessFile(part, "rw")) {
                    if (resumed) {
                        raf.seek(existing);
                    } else {
                        raf.setLength(0);
                    }

                    byte[] buf = new byte[64 * 1024];
                    long downloaded = existing;
                    long lastEmit = 0L;
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        if (downloadCancelled.get()) {
                            JSObject ev = new JSObject();
                            ev.put("id", id);
                            ev.put("fileName", fileName);
                            ev.put("status", "paused");
                            ev.put("downloadedBytes", downloaded);
                            ev.put("totalBytes", totalBytes);
                            notifyListeners("llmDownloadProgress", ev);
                            JSObject res = new JSObject();
                            res.put("paused", true);
                            res.put("downloadedBytes", downloaded);
                            call.resolve(res);
                            return;
                        }
                        raf.write(buf, 0, n);
                        downloaded += n;
                        long now = System.currentTimeMillis();
                        if (now - lastEmit >= 250) {
                            lastEmit = now;
                            JSObject ev = new JSObject();
                            ev.put("id", id);
                            ev.put("fileName", fileName);
                            ev.put("status", "downloading");
                            ev.put("downloadedBytes", downloaded);
                            ev.put("totalBytes", totalBytes);
                            ev.put("percent", totalBytes > 0 ? Math.min(100, (int) ((downloaded * 100L) / totalBytes)) : 0);
                            notifyListeners("llmDownloadProgress", ev);
                        }
                    }
                }

                if (!isValidGgufFile(part)) {
                    part.delete();
                    call.reject("Berkas yang diunduh bukan format GGUF yang sah.");
                    return;
                }

                if (expectedSha != null && !expectedSha.trim().isEmpty()) {
                    String actualSha = computeSha256(part);
                    if (!actualSha.equalsIgnoreCase(expectedSha.trim())) {
                        part.delete();
                        call.reject("Verifikasi integritas SHA-256 berkas GGUF gagal.");
                        return;
                    }
                }

                if (target.exists()) target.delete();
                if (!part.renameTo(target)) {
                    call.reject("Gagal menyelesaikan penyimpanan berkas model.");
                    return;
                }

                JSObject doneEv = new JSObject();
                doneEv.put("id", id);
                doneEv.put("fileName", fileName);
                doneEv.put("status", "done");
                doneEv.put("downloadedBytes", target.length());
                doneEv.put("totalBytes", target.length());
                doneEv.put("percent", 100);
                notifyListeners("llmDownloadProgress", doneEv);

                JSObject out = new JSObject();
                out.put("ok", true);
                out.put("fileName", fileName);
                out.put("sizeBytes", target.length());
                call.resolve(out);
            } catch (Exception e) {
                Log.e(TAG, "Gagal mengunduh model", e);
                call.reject("Unduhan terhenti: " + e.getMessage());
            } finally {
                if (conn != null) conn.disconnect();
            }
        });
    }

    @PluginMethod
    public void cancelDownload(PluginCall call) {
        downloadCancelled.set(true);
        JSObject out = new JSObject();
        out.put("ok", true);
        call.resolve(out);
    }

    @PluginMethod
    public void importLocalGguf(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("*/*");
        startActivityForResult(call, intent, "handleImportGgufResult");
    }

    @ActivityCallback
    private void handleImportGgufResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("Pemilihan berkas GGUF dibatalkan.");
            return;
        }
        Uri uri = result.getData().getData();
        if (uri == null) {
            call.reject("Berkas tidak ditemukan.");
            return;
        }

        ioExecutor.execute(() -> {
            try {
                String origName = queryDisplayName(uri);
                if (origName == null || origName.trim().isEmpty()) {
                    origName = "model-impor-" + System.currentTimeMillis() + ".gguf";
                }
                String safeName = sanitizeFileName(origName);
                if (!safeName.toLowerCase(Locale.ROOT).endsWith(".gguf")) {
                    safeName += ".gguf";
                }
                File temp = new File(getModelsDir(), safeName + ".import");
                File target = new File(getModelsDir(), safeName);

                ContentResolver cr = getContext().getContentResolver();
                try (InputStream in = cr.openInputStream(uri);
                     FileOutputStream out = new FileOutputStream(temp)) {
                    if (in == null) {
                        call.reject("Tidak dapat membaca berkas yang dipilih.");
                        return;
                    }
                    byte[] buf = new byte[64 * 1024];
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        out.write(buf, 0, n);
                    }
                }

                if (!isValidGgufFile(temp)) {
                    temp.delete();
                    call.reject("Berkas bukan format .gguf yang valid (header GGUF tidak cocok).");
                    return;
                }

                if (target.exists()) target.delete();
                if (!temp.renameTo(target)) {
                    temp.delete();
                    call.reject("Gagal menyimpan berkas model hasil impor.");
                    return;
                }

                JSObject res = new JSObject();
                res.put("ok", true);
                res.put("fileName", safeName);
                res.put("sizeBytes", target.length());
                call.resolve(res);
            } catch (Exception e) {
                call.reject("Gagal mengimpor berkas GGUF: " + e.getMessage());
            }
        });
    }

    private String queryDisplayName(Uri uri) {
        Cursor c = null;
        try {
            c = getContext().getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null);
            if (c != null && c.moveToFirst()) {
                return c.getString(0);
            }
        } catch (Exception ignored) {
        } finally {
            if (c != null) c.close();
        }
        return null;
    }

    @PluginMethod
    public void deleteModel(PluginCall call) {
        String fileName = sanitizeFileName(call.getString("fileName", ""));
        if (fileName.isEmpty()) {
            call.reject("Nama berkas kosong.");
            return;
        }
        ioExecutor.execute(() -> {
            if (fileName.equals(activeModelFile) && nativeLibAvailable) {
                nativeStop();
                nativeUnloadModel();
                activeModelFile = "";
            }
            File target = new File(getModelsDir(), fileName);
            File part = new File(getModelsDir(), fileName + ".part");
            boolean ok = (!target.exists() || target.delete()) && (!part.exists() || part.delete());
            JSObject out = new JSObject();
            out.put("ok", ok);
            call.resolve(out);
        });
    }

    @PluginMethod
    public void loadModel(PluginCall call) {
        if (!nativeLibAvailable) {
            call.reject("Mesin native llama.cpp belum dibundel pada APK ini.");
            return;
        }
        String fileName = sanitizeFileName(call.getString("fileName", ""));
        int nCtx = call.getInt("nCtx", 4096);
        int cores = Runtime.getRuntime().availableProcessors();
        /* Arsitektur Android big.LITTLE: 4 thread (performance cores) jauh lebih cepat daripada 6-8 thread yang terhambat core LITTLE */
        int defaultThreads = Math.max(2, Math.min(4, cores / 2));
        Integer reqThreads = call.getInt("nThreads");
        int nThreads = (reqThreads != null && reqThreads > 0)
            ? Math.max(1, Math.min(8, reqThreads))
            : defaultThreads;
        int autoUnloadMin = call.getInt("autoUnloadMinutes", 5);
        autoUnloadDelayMs = Math.max(0, autoUnloadMin) * 60L * 1000L;

        File f = new File(getModelsDir(), fileName);
        if (!isValidGgufFile(f)) {
            call.reject("Berkas model GGUF tidak ditemukan atau rusak: " + fileName);
            return;
        }

        /* Proteksi batas RAM sebelum memuat model agar HP tetap stabil */
        ActivityManager am = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
        if (am != null) {
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
            am.getMemoryInfo(mi);
            long needed = f.length() + MIN_FREE_RAM_RESERVE_BYTES;
            if (mi.availMem > 0 && mi.totalMem < needed) {
                call.reject("RAM perangkat tidak mencukupi untuk model ini secara aman.");
                return;
            }
        }

        llmExecutor.execute(() -> {
            boolean ok = nativeLoadModel(f.getAbsolutePath(), nCtx, nThreads);
            if (!ok) {
                activeModelFile = "";
                call.reject("Gagal memuat model GGUF ke llama.cpp.");
                return;
            }
            activeModelFile = fileName;
            activeCtxSize = nCtx;
            resetIdleTimer();
            JSObject out = new JSObject();
            out.put("ok", true);
            out.put("fileName", fileName);
            out.put("nCtx", activeCtxSize);
            call.resolve(out);
        });
    }

    @PluginMethod
    public void unloadModel(PluginCall call) {
        mainHandler.removeCallbacks(autoUnloadTask);
        if (!nativeLibAvailable) {
            activeModelFile = "";
            call.resolve(new JSObject().put("ok", true));
            return;
        }
        llmExecutor.execute(() -> {
            nativeStop();
            nativeUnloadModel();
            activeModelFile = "";
            call.resolve(new JSObject().put("ok", true));
        });
    }

    @PluginMethod
    public void stopGeneration(PluginCall call) {
        if (nativeLibAvailable) {
            nativeStop();
        }
        call.resolve(new JSObject().put("ok", true));
    }

    @PluginMethod
    public void clearKvCache(PluginCall call) {
        if (nativeLibAvailable) {
            llmExecutor.execute(() -> {
                if (!generating.get()) nativeClearKvCache();
            });
        }
        call.resolve(new JSObject().put("ok", true));
    }

    @PluginMethod
    public void generate(PluginCall call) {
        if (!nativeLibAvailable) {
            call.reject("Mesin native llama.cpp tidak tersedia.");
            return;
        }
        String requestId = call.getString("requestId", String.valueOf(System.currentTimeMillis()));
        JSArray messages = call.getArray("messages");
        if (messages == null || messages.length() == 0) {
            call.reject("Daftar pesan kosong.");
            return;
        }

        int maxTokens = call.getInt("maxTokens", 512);
        float temperature = call.getFloat("temperature", 0.7f);
        float topP = call.getFloat("topP", 0.9f);
        float repeatPenalty = call.getFloat("repeatPenalty", 1.12f);
        boolean disableThinking = Boolean.TRUE.equals(call.getBoolean("disableThinking", false));

        final int count = messages.length();
        final String[] roles = new String[count];
        final String[] contents = new String[count];
        try {
            JSONArray raw = messages;
            for (int i = 0; i < count; i++) {
                JSONObject m = raw.getJSONObject(i);
                roles[i] = m.optString("role", "user");
                contents[i] = m.optString("content", "");
            }
        } catch (Exception e) {
            call.reject("Format array pesan tidak valid.");
            return;
        }

        mainHandler.removeCallbacks(autoUnloadTask);
        llmExecutor.execute(() -> {
            if (!nativeIsLoaded()) {
                call.reject("Belum ada model GGUF yang dimuat ke memori.");
                return;
            }
            generating.set(true);
            final long startMs = System.currentTimeMillis();
            final long[] firstTokenMs = new long[]{0L};
            final long[] lastEmitMs = new long[]{0L};
            final StringBuilder pendingChunk = new StringBuilder();
            final StringBuilder fullText = new StringBuilder();
            try {
                String prompt = nativeApplyChatTemplate(roles, contents, true);
                /* Paksa Qwen3/Qwen3.5 langsung menjawab tanpa berpikir panjang saat disableThinking aktif,
                   sekaligus jaga konsistensi prefix <think>\n\n</think>\n pada balasan assistant terdahulu
                   agar KV-Cache / recurrent state Gated DeltaNet 100% exact-prefix antar giliran! */
                if (disableThinking && prompt != null) {
                    if (prompt.contains("<|im_start|>assistant\n")) {
                        prompt = prompt.replaceAll(
                            "<\\|im_start\\|>assistant\\n(?!<think>)",
                            "<|im_start|>assistant\n<think>\n\n</think>\n"
                        );
                    } else if (prompt.endsWith("<think>\n")) {
                        prompt = prompt + "\n</think>\n";
                    } else if (prompt.endsWith("<think>")) {
                        prompt = prompt + "\n\n</think>\n";
                    } else if (prompt.endsWith("<|im_start|>assistant")) {
                        prompt = prompt + "\n<think>\n\n</think>\n";
                    }
                }
                int nGenerated = nativeGenerate(prompt, maxTokens, temperature, topP, repeatPenalty, bytes -> {
                    long now = System.currentTimeMillis();
                    boolean isFirst = (firstTokenMs[0] == 0L);
                    if (isFirst) {
                        firstTokenMs[0] = now;
                    }
                    String piece = new String(bytes, StandardCharsets.UTF_8);
                    fullText.append(piece);
                    pendingChunk.append(piece);
                    /* Kirim instan pada token pertama (TTFT 0ms), lalu batch ~35ms / 24 char untuk hemat CPU WebView */
                    if (isFirst || pendingChunk.length() >= 24 || (now - lastEmitMs[0]) >= 35L) {
                        String chunkOut = pendingChunk.toString();
                        pendingChunk.setLength(0);
                        lastEmitMs[0] = now;
                        JSObject ev = new JSObject();
                        ev.put("requestId", requestId);
                        ev.put("token", chunkOut);
                        ev.put("done", false);
                        notifyListeners("llmToken", ev);
                    }
                });
                if (pendingChunk.length() > 0) {
                    JSObject ev = new JSObject();
                    ev.put("requestId", requestId);
                    ev.put("token", pendingChunk.toString());
                    ev.put("done", false);
                    notifyListeners("llmToken", ev);
                    pendingChunk.setLength(0);
                }

                long endMs = System.currentTimeMillis();
                long elapsed = Math.max(1L, endMs - startMs);
                long prefillMs = firstTokenMs[0] > 0L ? Math.max(0L, firstTokenMs[0] - startMs) : elapsed;
                long decodeMs = firstTokenMs[0] > 0L ? Math.max(1L, endMs - firstTokenMs[0]) : elapsed;
                double tokPerSec = nGenerated > 1
                    ? ((nGenerated - 1) * 1000.0) / decodeMs
                    : (nGenerated > 0 ? (nGenerated * 1000.0) / elapsed : 0.0);
                int reusedTokens = Math.max(0, nativeGetLastCacheReused());

                JSObject doneEv = new JSObject();
                doneEv.put("requestId", requestId);
                doneEv.put("token", "");
                doneEv.put("done", true);
                doneEv.put("tokensGenerated", Math.max(0, nGenerated));
                doneEv.put("tokensPerSec", Math.round(tokPerSec * 10.0) / 10.0);
                doneEv.put("prefillMs", prefillMs);
                doneEv.put("decodeMs", decodeMs);
                doneEv.put("cacheReusedTokens", reusedTokens);
                notifyListeners("llmToken", doneEv);

                JSObject out = new JSObject();
                out.put("ok", nGenerated >= 0);
                out.put("requestId", requestId);
                out.put("text", fullText.toString());
                out.put("tokensGenerated", Math.max(0, nGenerated));
                out.put("tokensPerSec", Math.round(tokPerSec * 10.0) / 10.0);
                out.put("prefillMs", prefillMs);
                out.put("decodeMs", decodeMs);
                out.put("cacheReusedTokens", reusedTokens);
                out.put("elapsedMs", elapsed);
                call.resolve(out);
            } catch (Exception e) {
                call.reject("Kesalahan inferensi lokal: " + e.getMessage());
            } finally {
                generating.set(false);
                resetIdleTimer();
            }
        });
    }

    /* ── FASE 5: WEB SEARCH BEBAS-CORS (OPSIONAL) & TTS LOKAL ANDROID ──── */

    private boolean isPublicHttpUrl(String rawUrl) {
        if (rawUrl == null) return false;
        String u = rawUrl.trim();
        if (!(u.startsWith("https://") || u.startsWith("http://"))) return false;
        try {
            URL parsed = new URL(u);
            String host = parsed.getHost();
            if (host == null || host.isEmpty()) return false;
            String low = host.toLowerCase(Locale.ROOT);
            if (low.equals("localhost") || low.endsWith(".local") || low.startsWith("127.")
                || low.startsWith("10.") || low.startsWith("192.168.") || low.startsWith("169.254.")
                || low.equals("::1") || low.equals("0.0.0.0")) {
                return false;
            }
            InetAddress addr = InetAddress.getByName(host);
            if (addr.isAnyLocalAddress() || addr.isLoopbackAddress() || addr.isSiteLocalAddress() || addr.isLinkLocalAddress()) {
                return false;
            }
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private String httpGetText(String urlStr, int maxBytes) throws Exception {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(urlStr);
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(12000);
            conn.setReadTimeout(15000);
            conn.setInstanceFollowRedirects(true);
            conn.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14) HaraAssistant/1.0");
            conn.setRequestProperty("Accept-Language", "id,en;q=0.8,ja;q=0.7");
            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) {
                throw new Exception("HTTP " + code);
            }
            try (InputStream in = new BufferedInputStream(conn.getInputStream());
                 ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
                byte[] buf = new byte[16 * 1024];
                int total = 0;
                int n;
                while ((n = in.read(buf)) != -1 && total < maxBytes) {
                    int take = Math.min(n, maxBytes - total);
                    bos.write(buf, 0, take);
                    total += take;
                }
                return new String(bos.toByteArray(), StandardCharsets.UTF_8);
            }
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private String stripHtmlText(String html) {
        if (html == null || html.isEmpty()) return "";
        String s = html
            .replaceAll("(?is)<script[^>]*>.*?</script>", " ")
            .replaceAll("(?is)<style[^>]*>.*?</style>", " ")
            .replaceAll("(?is)<noscript[^>]*>.*?</noscript>", " ")
            .replaceAll("(?is)<[^>]+>", " ")
            .replace("&amp;", "&")
            .replace("&lt;", "<")
            .replace("&gt;", ">")
            .replace("&quot;", "\"")
            .replace("&#39;", "'")
            .replace("&nbsp;", " ")
            .replaceAll("\\s+", " ")
            .trim();
        return s;
    }

    private String unwrapDdgUrl(String raw) {
        if (raw == null) return "";
        String u = raw.replace("&amp;", "&").trim();
        if (u.startsWith("//")) u = "https:" + u;
        int idx = u.indexOf("uddg=");
        if (idx >= 0) {
            int end = u.indexOf('&', idx + 5);
            String enc = end > 0 ? u.substring(idx + 5, end) : u.substring(idx + 5);
            try {
                u = URLDecoder.decode(enc, "UTF-8");
            } catch (Exception ignored) {}
        }
        return (u.startsWith("https://") || u.startsWith("http://")) ? u : "";
    }

    @PluginMethod
    public void webSearch(PluginCall call) {
        String query = call.getString("query", "").trim();
        int limit = Math.max(1, Math.min(8, call.getInt("limit", 5)));
        if (query.isEmpty()) {
            call.reject("Kata kunci pencarian kosong.");
            return;
        }
        ioExecutor.execute(() -> {
            JSArray results = new JSArray();
            try {
                String qEnc = URLEncoder.encode(query, "UTF-8");
                String html = httpGetText("https://html.duckduckgo.com/html/?q=" + qEnc, 350 * 1024);
                Pattern pLink = Pattern.compile("(?is)<a[^>]*class=\"[^\"]*result__a[^\"]*\"[^>]*href=\"([^\"]+)\"[^>]*>(.*?)</a>");
                Pattern pSnip = Pattern.compile("(?is)class=\"[^\"]*result__snippet[^\"]*\"[^>]*>(.*?)</(?:a|div|span)>");
                Matcher mLink = pLink.matcher(html);
                Matcher mSnip = pSnip.matcher(html);
                while (mLink.find() && results.length() < limit) {
                    String url = unwrapDdgUrl(mLink.group(1));
                    String title = stripHtmlText(mLink.group(2));
                    String snippet = mSnip.find() ? stripHtmlText(mSnip.group(1)) : "";
                    if (url.isEmpty() || title.isEmpty()) continue;
                    String domain = "";
                    try { domain = new URL(url).getHost(); } catch (Exception ignored) {}
                    JSObject item = new JSObject();
                    item.put("title", title);
                    item.put("url", url);
                    item.put("snippet", snippet);
                    item.put("domain", domain);
                    results.put(item);
                }
            } catch (Exception e) {
                Log.w(TAG, "Pencarian DuckDuckGo gagal, mencoba fallback Wikipedia: " + e.getMessage());
            }

            if (results.length() == 0) {
                try {
                    String qEnc = URLEncoder.encode(query, "UTF-8");
                    String jsonStr = httpGetText(
                        "https://id.wikipedia.org/w/api.php?action=opensearch&format=json&limit=" + limit + "&search=" + qEnc,
                        120 * 1024
                    );
                    JSONArray arr = new JSONArray(jsonStr);
                    JSONArray titles = arr.optJSONArray(1);
                    JSONArray descs = arr.optJSONArray(2);
                    JSONArray urls = arr.optJSONArray(3);
                    if (titles != null && urls != null) {
                        for (int i = 0; i < titles.length() && results.length() < limit; i++) {
                            String url = urls.optString(i, "");
                            if (!url.startsWith("https://")) continue;
                            JSObject item = new JSObject();
                            item.put("title", titles.optString(i, ""));
                            item.put("url", url);
                            item.put("snippet", descs != null ? descs.optString(i, "") : "");
                            item.put("domain", "id.wikipedia.org");
                            results.put(item);
                        }
                    }
                } catch (Exception ignored) {}
            }

            JSObject out = new JSObject();
            out.put("ok", true);
            out.put("query", query);
            out.put("results", results);
            call.resolve(out);
        });
    }

    @PluginMethod
    public void fetchWebPage(PluginCall call) {
        String url = call.getString("url", "").trim();
        int maxChars = Math.max(400, Math.min(8000, call.getInt("maxChars", 3200)));
        if (!isPublicHttpUrl(url)) {
            call.reject("URL publik tidak valid atau diblokir demi keamanan.");
            return;
        }
        ioExecutor.execute(() -> {
            try {
                String html = httpGetText(url, 320 * 1024);
                String text = stripHtmlText(html);
                if (text.length() > maxChars) {
                    text = text.substring(0, maxChars) + "…";
                }
                JSObject out = new JSObject();
                out.put("ok", true);
                out.put("url", url);
                out.put("text", text);
                call.resolve(out);
            } catch (Exception e) {
                call.reject("Gagal membaca halaman web: " + e.getMessage());
            }
        });
    }

    private Locale resolveLocale(String lang) {
        if (lang == null) return new Locale("id", "ID");
        String l = lang.toLowerCase(Locale.ROOT);
        if (l.startsWith("en")) return Locale.US;
        if (l.startsWith("ja")) return Locale.JAPAN;
        return new Locale("id", "ID");
    }

    @PluginMethod
    public void speakText(PluginCall call) {
        String text = call.getString("text", "").trim();
        String lang = call.getString("lang", "id");
        float rate = Math.max(0.5f, Math.min(2.0f, call.getFloat("rate", 1.0f)));
        float pitch = Math.max(0.5f, Math.min(2.0f, call.getFloat("pitch", 1.0f)));

        if (text.isEmpty()) {
            call.resolve(new JSObject().put("ok", false));
            return;
        }
        String safeText = text.length() > 1600 ? text.substring(0, 1600) : text;

        mainHandler.post(() -> {
            Runnable runSpeak = () -> {
                if (ttsEngine == null || !ttsReady) {
                    call.reject("Mesin Text-to-Speech Android belum siap.");
                    return;
                }
                ttsEngine.setLanguage(resolveLocale(lang));
                ttsEngine.setSpeechRate(rate);
                ttsEngine.setPitch(pitch);
                ttsEngine.speak(safeText, TextToSpeech.QUEUE_FLUSH, null, "hara_tts_" + System.currentTimeMillis());
                call.resolve(new JSObject().put("ok", true));
            };

            if (ttsEngine == null) {
                ttsEngine = new TextToSpeech(getContext(), status -> {
                    ttsReady = (status == TextToSpeech.SUCCESS);
                    runSpeak.run();
                });
            } else {
                runSpeak.run();
            }
        });
    }

    @PluginMethod
    public void stopSpeaking(PluginCall call) {
        mainHandler.post(() -> {
            if (ttsEngine != null) {
                try { ttsEngine.stop(); } catch (Exception ignored) {}
            }
            call.resolve(new JSObject().put("ok", true));
        });
    }

    private String computeSha256(File file) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new BufferedInputStream(new FileInputStream(file))) {
            byte[] buf = new byte[64 * 1024];
            int n;
            while ((n = in.read(buf)) != -1) {
                md.update(buf, 0, n);
            }
        }
        byte[] dig = md.digest();
        StringBuilder sb = new StringBuilder(dig.length * 2);
        for (byte b : dig) {
            sb.append(String.format(Locale.ROOT, "%02x", b));
        }
        return sb.toString();
    }
}
