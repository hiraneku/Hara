package id.hara.app;

import android.Manifest;
import android.content.ContentUris;
import android.content.Context;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.HashSet;
import java.util.Locale;

/** Semua audio di MediaStore, ditambah WebM/WebA/MKA dari koleksi Video, Files, dan Downloads. */
@CapacitorPlugin(
    name = "AudioLibrary",
    permissions = {
        @Permission(alias = "media", strings = {
            Manifest.permission.READ_MEDIA_AUDIO,
            Manifest.permission.READ_MEDIA_VIDEO
        }),
        @Permission(alias = "videoMedia", strings = {
            Manifest.permission.READ_MEDIA_VIDEO
        }),
        @Permission(alias = "legacyMedia", strings = { Manifest.permission.READ_EXTERNAL_STORAGE })
    }
)
public final class AudioLibraryPlugin extends Plugin {

    private boolean punyaIzinAudio() {
        String izin = Build.VERSION.SDK_INT >= 33
            ? Manifest.permission.READ_MEDIA_AUDIO
            : Manifest.permission.READ_EXTERNAL_STORAGE;
        return ContextCompat.checkSelfPermission(getContext(), izin) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean punyaIzinVideo() {
        if (Build.VERSION.SDK_INT < 33) return punyaIzinAudio();
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_MEDIA_VIDEO) == PackageManager.PERMISSION_GRANTED;
    }

    private JSObject statusIzin() {
        boolean audio = punyaIzinAudio();
        boolean video = punyaIzinVideo();
        return new JSObject()
            .put("granted", audio || video)
            .put("audioGranted", audio)
            .put("videoGranted", video);
    }

    @PluginMethod
    public void checkAccess(PluginCall call) {
        call.resolve(statusIzin());
    }

    @PluginMethod
    public void requestAccess(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33) {
            boolean audio = punyaIzinAudio();
            boolean video = punyaIzinVideo();
            if (audio && video) {
                call.resolve(statusIzin());
                return;
            }
            /* Pengguna lama yang sudah memberi izin audio tetapi belum izin video (WebM):
               minta langsung izin video agar dialog Android muncul untuk berkas WebM. */
            if (audio && !video) {
                requestPermissionForAlias("videoMedia", call, "selesaiMintaAkses");
                return;
            }
            requestPermissionForAlias("media", call, "selesaiMintaAkses");
        } else {
            if (punyaIzinAudio()) {
                call.resolve(statusIzin());
                return;
            }
            requestPermissionForAlias("legacyMedia", call, "selesaiMintaAkses");
        }
    }

    @PermissionCallback
    private void selesaiMintaAkses(PluginCall call) {
        call.resolve(statusIzin());
    }

    @PluginMethod
    public void listAudio(PluginCall call) {
        boolean audioGranted = punyaIzinAudio();
        boolean videoGranted = punyaIzinVideo();
        if (!audioGranted && !videoGranted) {
            call.resolve(new JSObject().put("granted", false).put("audioGranted", false)
                .put("videoGranted", false).put("songs", new JSArray()));
            return;
        }

        JSArray songs = new JSArray();
        HashSet<String> kunciAda = new HashSet<>();
        Context context = getContext();
        try {
            if (audioGranted) bacaKoleksiAudio(context, songs, kunciAda);
            if (videoGranted) bacaWebmPerangkat(context, songs, kunciAda);
            /* Tangkap .webm/.weba/.mka/.opus yang diindeks Android di MediaStore.Files
               atau MediaStore.Downloads (mis. unduhan browser/Telegram/yt-dlp). */
            bacaWebmDariFiles(context, songs, kunciAda);
            call.resolve(new JSObject().put("granted", true).put("audioGranted", audioGranted)
                .put("videoGranted", videoGranted).put("songs", songs));
        } catch (Exception e) {
            call.reject("Tidak dapat membaca pustaka audio perangkat", e);
        }
    }

    private boolean tandaiJikaBaru(HashSet<String> kunciAda, Uri uri, String nama, long ukuran) {
        String u = uri.toString();
        if (kunciAda.contains(u)) return false;
        String fileKey = "";
        if (nama != null && !nama.trim().isEmpty() && ukuran > 0) {
            fileKey = "f:" + nama.trim().toLowerCase(Locale.ROOT) + "|" + ukuran;
            if (kunciAda.contains(fileKey)) return false;
        }
        kunciAda.add(u);
        if (!fileKey.isEmpty()) kunciAda.add(fileKey);
        return true;
    }

    private void bacaKoleksiAudio(Context context, JSArray songs, HashSet<String> kunciAda) throws Exception {
        Uri koleksi = Build.VERSION.SDK_INT >= 29
            ? MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL)
            : MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
        String[] kolom = kolomAudio();
        try (Cursor c = context.getContentResolver().query(
            koleksi, kolom, null, null, MediaStore.Audio.Media.TITLE + " COLLATE NOCASE ASC")) {
            if (c == null) return;
            int idI = c.getColumnIndexOrThrow(MediaStore.Audio.Media._ID);
            int judulI = c.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE);
            int namaI = c.getColumnIndexOrThrow(MediaStore.Audio.Media.DISPLAY_NAME);
            int artisI = c.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST);
            int albumI = c.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM);
            int durasiI = c.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION);
            int ukuranI = c.getColumnIndexOrThrow(MediaStore.Audio.Media.SIZE);
            int mimeI = c.getColumnIndexOrThrow(MediaStore.Audio.Media.MIME_TYPE);
            int ditambahI = c.getColumnIndexOrThrow(MediaStore.Audio.Media.DATE_ADDED);
            int albumIdI = c.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM_ID);
            int lokasiI = Build.VERSION.SDK_INT >= 29
                ? c.getColumnIndex(MediaStore.MediaColumns.RELATIVE_PATH) : -1;

            while (c.moveToNext()) {
                long id = c.getLong(idI);
                String nama = c.isNull(namaI) ? "" : c.getString(namaI);
                long ukuran = c.isNull(ukuranI) ? 0 : c.getLong(ukuranI);
                Uri itemUri = ContentUris.withAppendedId(koleksi, id);
                if (!tandaiJikaBaru(kunciAda, itemUri, nama, ukuran)) continue;
                String judul = c.isNull(judulI) ? "" : c.getString(judulI);
                if (judul.trim().isEmpty()) judul = judulDariNama(nama);
                JSObject lagu = buatLagu(
                    "audio:" + id, itemUri, judul, nama,
                    c.isNull(artisI) ? "" : c.getString(artisI),
                    c.isNull(albumI) ? "" : c.getString(albumI),
                    c.isNull(durasiI) ? 0 : c.getLong(durasiI),
                    ukuran,
                    c.isNull(mimeI) ? "audio/*" : c.getString(mimeI),
                    c.isNull(ditambahI) ? 0 : c.getLong(ditambahI),
                    c.isNull(albumIdI) ? 0 : c.getLong(albumIdI),
                    lokasiI >= 0 && !c.isNull(lokasiI) ? c.getString(lokasiI) : ""
                );
                songs.put(lagu);
            }
        }
    }

    /* Android sering mengindeks .webm/.weba pada koleksi video, bukan audio.
       Ambil wadah WebM/WebA/MKA saja agar video biasa tidak memenuhi pustaka Musik. */
    private void bacaWebmPerangkat(Context context, JSArray songs, HashSet<String> kunciAda) throws Exception {
        Uri koleksi = Build.VERSION.SDK_INT >= 29
            ? MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL)
            : MediaStore.Video.Media.EXTERNAL_CONTENT_URI;
        String[] kolom = kolomVideo();
        try (Cursor c = context.getContentResolver().query(
            koleksi, kolom, null, null, MediaStore.Video.Media.TITLE + " COLLATE NOCASE ASC")) {
            if (c == null) return;
            int idI = c.getColumnIndexOrThrow(MediaStore.Video.Media._ID);
            int judulI = c.getColumnIndexOrThrow(MediaStore.Video.Media.TITLE);
            int namaI = c.getColumnIndexOrThrow(MediaStore.Video.Media.DISPLAY_NAME);
            int durasiI = c.getColumnIndexOrThrow(MediaStore.Video.Media.DURATION);
            int ukuranI = c.getColumnIndexOrThrow(MediaStore.Video.Media.SIZE);
            int mimeI = c.getColumnIndexOrThrow(MediaStore.Video.Media.MIME_TYPE);
            int ditambahI = c.getColumnIndexOrThrow(MediaStore.Video.Media.DATE_ADDED);
            int lokasiI = Build.VERSION.SDK_INT >= 29
                ? c.getColumnIndex(MediaStore.MediaColumns.RELATIVE_PATH) : -1;

            while (c.moveToNext()) {
                String nama = c.isNull(namaI) ? "" : c.getString(namaI);
                String mime = c.isNull(mimeI) ? "" : c.getString(mimeI);
                if (!wadahWebm(mime, nama)) continue;
                long id = c.getLong(idI);
                long ukuran = c.isNull(ukuranI) ? 0 : c.getLong(ukuranI);
                Uri itemUri = ContentUris.withAppendedId(koleksi, id);
                if (!tandaiJikaBaru(kunciAda, itemUri, nama, ukuran)) continue;
                String judul = c.isNull(judulI) ? "" : c.getString(judulI);
                if (judul.trim().isEmpty()) judul = judulDariNama(nama);
                songs.put(buatLagu(
                    "video:" + id, itemUri, judul, nama,
                    "", "WebM", c.isNull(durasiI) ? 0 : c.getLong(durasiI),
                    ukuran, mime.isEmpty() ? "audio/webm" : mime,
                    c.isNull(ditambahI) ? 0 : c.getLong(ditambahI), 0,
                    lokasiI >= 0 && !c.isNull(lokasiI) ? c.getString(lokasiI) : ""
                ));
            }
        }
    }

    /* Banyak file .webm/.weba/.mka/.opus dari unduhan browser/aplikasi diindeks Android
       di MediaStore.Files atau MediaStore.Downloads dengan tipe NONE/DOCUMENT, bukan Audio/Video. */
    private void bacaWebmDariFiles(Context context, JSArray songs, HashSet<String> kunciAda) {
        Uri filesUri = Build.VERSION.SDK_INT >= 29
            ? MediaStore.Files.getContentUri(MediaStore.VOLUME_EXTERNAL)
            : MediaStore.Files.getContentUri("external");
        pindaiKoleksiBerkas(context, filesUri, "file:", songs, kunciAda);

        if (Build.VERSION.SDK_INT >= 29) {
            Uri dlUri = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL);
            pindaiKoleksiBerkas(context, dlUri, "dl:", songs, kunciAda);
        }
    }

    private void pindaiKoleksiBerkas(Context context, Uri koleksi, String prefixId, JSArray songs, HashSet<String> kunciAda) {
        String[] kolom = kolomBerkas();
        String seleksi =
            MediaStore.MediaColumns.DISPLAY_NAME + " LIKE '%.webm' OR " +
            MediaStore.MediaColumns.DISPLAY_NAME + " LIKE '%.weba' OR " +
            MediaStore.MediaColumns.DISPLAY_NAME + " LIKE '%.mka' OR " +
            MediaStore.MediaColumns.DISPLAY_NAME + " LIKE '%.opus' OR " +
            MediaStore.MediaColumns.MIME_TYPE + " IN ('audio/webm','video/webm','audio/x-matroska','audio/opus')";
        try (Cursor c = context.getContentResolver().query(
            koleksi, kolom, seleksi, null, MediaStore.MediaColumns.DISPLAY_NAME + " COLLATE NOCASE ASC")) {
            if (c == null) return;
            int idI = c.getColumnIndex(MediaStore.MediaColumns._ID);
            int judulI = c.getColumnIndex(MediaStore.MediaColumns.TITLE);
            int namaI = c.getColumnIndex(MediaStore.MediaColumns.DISPLAY_NAME);
            int ukuranI = c.getColumnIndex(MediaStore.MediaColumns.SIZE);
            int mimeI = c.getColumnIndex(MediaStore.MediaColumns.MIME_TYPE);
            int ditambahI = c.getColumnIndex(MediaStore.MediaColumns.DATE_ADDED);
            int durasiI = Build.VERSION.SDK_INT >= 29 ? c.getColumnIndex(MediaStore.MediaColumns.DURATION) : -1;
            int lokasiI = Build.VERSION.SDK_INT >= 29 ? c.getColumnIndex(MediaStore.MediaColumns.RELATIVE_PATH) : -1;
            if (idI < 0 || namaI < 0) return;

            while (c.moveToNext()) {
                String nama = c.isNull(namaI) ? "" : c.getString(namaI);
                String mime = mimeI >= 0 && !c.isNull(mimeI) ? c.getString(mimeI) : "";
                long ukuran = ukuranI >= 0 && !c.isNull(ukuranI) ? c.getLong(ukuranI) : 0;
                if (ukuran <= 0) continue;
                if (!wadahWebmAtauOpus(mime, nama)) continue;
                long id = c.getLong(idI);
                Uri itemUri = ContentUris.withAppendedId(koleksi, id);
                if (!tandaiJikaBaru(kunciAda, itemUri, nama, ukuran)) continue;
                String judul = judulI >= 0 && !c.isNull(judulI) ? c.getString(judulI) : "";
                if (judul.trim().isEmpty()) judul = judulDariNama(nama);
                long durasi = durasiI >= 0 && !c.isNull(durasiI) ? c.getLong(durasiI) : 0;
                long ditambah = ditambahI >= 0 && !c.isNull(ditambahI) ? c.getLong(ditambahI) : 0;
                String lokasi = lokasiI >= 0 && !c.isNull(lokasiI) ? c.getString(lokasiI) : "";
                String mimeAkhir = mime.isEmpty() ? (nama.toLowerCase(Locale.ROOT).endsWith(".opus") ? "audio/opus" : "audio/webm") : mime;
                songs.put(buatLagu(
                    prefixId + id, itemUri, judul, nama,
                    "", "WebM", durasi, ukuran, mimeAkhir, ditambah, 0, lokasi
                ));
            }
        } catch (Exception ignored) {
            /* Sebagian OEM membatasi query MediaStore.Files/Downloads — tetap lanjutkan hasil Audio & Video. */
        }
    }

    private boolean wadahWebm(String mime, String nama) {
        String tipe = mime == null ? "" : mime.toLowerCase(Locale.ROOT);
        String file = nama == null ? "" : nama.toLowerCase(Locale.ROOT);
        return tipe.equals("video/webm") || tipe.equals("audio/webm") || tipe.equals("audio/x-matroska")
            || file.endsWith(".webm") || file.endsWith(".weba") || file.endsWith(".mka");
    }

    private boolean wadahWebmAtauOpus(String mime, String nama) {
        if (wadahWebm(mime, nama)) return true;
        String tipe = mime == null ? "" : mime.toLowerCase(Locale.ROOT);
        String file = nama == null ? "" : nama.toLowerCase(Locale.ROOT);
        return tipe.equals("audio/opus") || file.endsWith(".opus");
    }

    private String judulDariNama(String nama) {
        if (nama == null) return "";
        String t = nama.trim();
        int dot = t.lastIndexOf('.');
        return dot > 0 ? t.substring(0, dot) : t;
    }

    private String bersihkanTag(String s) {
        if (s == null) return "";
        String t = s.trim();
        if (t.isEmpty() || "<unknown>".equalsIgnoreCase(t) || "unknown".equalsIgnoreCase(t)) return "";
        return t;
    }

    private JSObject buatLagu(String id, Uri uri, String judul, String nama, String artis, String album,
        long durasi, long ukuran, String mime, long ditambah, long albumId, String lokasi) {
        String albumArtUri = albumId > 0
            ? ContentUris.withAppendedId(Uri.parse("content://media/external/audio/albumart"), albumId).toString()
            : "";
        return new JSObject()
            .put("id", id)
            .put("uri", uri.toString())
            .put("title", judul)
            .put("displayName", nama)
            .put("artist", bersihkanTag(artis))
            .put("album", bersihkanTag(album))
            .put("duration", durasi)
            .put("size", ukuran)
            .put("mimeType", mime)
            .put("dateAdded", ditambah)
            .put("albumId", albumId)
            .put("albumArtUri", albumArtUri)
            .put("location", lokasi);
    }

    private String[] kolomAudio() {
        if (Build.VERSION.SDK_INT >= 29) {
            return new String[] {
                MediaStore.Audio.Media._ID, MediaStore.Audio.Media.TITLE,
                MediaStore.Audio.Media.DISPLAY_NAME, MediaStore.Audio.Media.ARTIST,
                MediaStore.Audio.Media.ALBUM, MediaStore.Audio.Media.DURATION,
                MediaStore.Audio.Media.SIZE, MediaStore.Audio.Media.MIME_TYPE,
                MediaStore.Audio.Media.DATE_ADDED, MediaStore.Audio.Media.ALBUM_ID,
                MediaStore.MediaColumns.RELATIVE_PATH
            };
        }
        return new String[] {
            MediaStore.Audio.Media._ID, MediaStore.Audio.Media.TITLE,
            MediaStore.Audio.Media.DISPLAY_NAME, MediaStore.Audio.Media.ARTIST,
            MediaStore.Audio.Media.ALBUM, MediaStore.Audio.Media.DURATION,
            MediaStore.Audio.Media.SIZE, MediaStore.Audio.Media.MIME_TYPE,
            MediaStore.Audio.Media.DATE_ADDED, MediaStore.Audio.Media.ALBUM_ID
        };
    }

    private String[] kolomVideo() {
        if (Build.VERSION.SDK_INT >= 29) {
            return new String[] {
                MediaStore.Video.Media._ID, MediaStore.Video.Media.TITLE,
                MediaStore.Video.Media.DISPLAY_NAME, MediaStore.Video.Media.DURATION,
                MediaStore.Video.Media.SIZE, MediaStore.Video.Media.MIME_TYPE,
                MediaStore.Video.Media.DATE_ADDED, MediaStore.MediaColumns.RELATIVE_PATH
            };
        }
        return new String[] {
            MediaStore.Video.Media._ID, MediaStore.Video.Media.TITLE,
            MediaStore.Video.Media.DISPLAY_NAME, MediaStore.Video.Media.DURATION,
            MediaStore.Video.Media.SIZE, MediaStore.Video.Media.MIME_TYPE,
            MediaStore.Video.Media.DATE_ADDED
        };
    }

    private String[] kolomBerkas() {
        if (Build.VERSION.SDK_INT >= 29) {
            return new String[] {
                MediaStore.MediaColumns._ID, MediaStore.MediaColumns.TITLE,
                MediaStore.MediaColumns.DISPLAY_NAME, MediaStore.MediaColumns.DURATION,
                MediaStore.MediaColumns.SIZE, MediaStore.MediaColumns.MIME_TYPE,
                MediaStore.MediaColumns.DATE_ADDED, MediaStore.MediaColumns.RELATIVE_PATH
            };
        }
        return new String[] {
            MediaStore.MediaColumns._ID, MediaStore.MediaColumns.TITLE,
            MediaStore.MediaColumns.DISPLAY_NAME, MediaStore.MediaColumns.SIZE,
            MediaStore.MediaColumns.MIME_TYPE, MediaStore.MediaColumns.DATE_ADDED
        };
    }
}
