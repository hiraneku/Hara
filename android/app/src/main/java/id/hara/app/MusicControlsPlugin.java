package id.hara.app;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Native Android MediaSession untuk kontrol pemutar pada shade notifikasi dan layar kunci. */
@CapacitorPlugin(name = "MusicControls")
public final class MusicControlsPlugin extends Plugin {
    private static volatile MusicControlsPlugin activeInstance = null;

    private MediaSession session;
    private BroadcastReceiver noisyReceiver;
    private boolean noisyReceiverRegistered = false;
    private boolean playbackServiceRunning = false;
    private String serviceTitle = "";
    private String serviceArtist = "";
    private boolean servicePlaying = false;
    private String lastArtworkKey = "";
    private Bitmap lastArtworkBitmap = null;
    private AudioManager audioManager;
    private AudioFocusRequest audioFocusRequest;
    private volatile boolean keepFocusDuringTransient = false;
    private volatile boolean hasAudioFocus = false;

    private final AudioManager.OnAudioFocusChangeListener focusListener = change -> {
        String state = change == AudioManager.AUDIOFOCUS_GAIN ? "gain"
            : change == AudioManager.AUDIOFOCUS_LOSS ? "loss"
            : change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT ? "transient"
            : change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK ? "duck" : "unknown";
        keepFocusDuringTransient = "transient".equals(state) || "duck".equals(state);
        if ("gain".equals(state)) hasAudioFocus = true;
        else if ("loss".equals(state) || "transient".equals(state)) hasAudioFocus = false;
        notifyListeners("audioFocus", new JSObject().put("state", state));
    };

    public static void dispatchServiceAction(String action) {
        MusicControlsPlugin inst = activeInstance;
        if (inst != null && action != null) {
            inst.kirimAksi(action, null);
        }
    }

    @Override
    public void load() {
        super.load();
        activeInstance = this;
    }

    private boolean requestFocusInternal() {
        if (audioManager == null) audioManager = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        if (audioManager == null) return false;
        if (Build.VERSION.SDK_INT >= 26) {
            if (audioFocusRequest == null) {
                AudioAttributes attributes = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build();
                audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                    .setAudioAttributes(attributes)
                    .setOnAudioFocusChangeListener(focusListener)
                    .setWillPauseWhenDucked(false)
                    .build();
            }
            boolean granted = audioManager.requestAudioFocus(audioFocusRequest) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
            if (granted) hasAudioFocus = true;
            return granted;
        }
        boolean granted = audioManager.requestAudioFocus(focusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN)
            == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
        if (granted) hasAudioFocus = true;
        return granted;
    }

    private void abandonFocusInternal() {
        hasAudioFocus = false;
        if (audioManager == null) return;
        if (Build.VERSION.SDK_INT >= 26 && audioFocusRequest != null) audioManager.abandonAudioFocusRequest(audioFocusRequest);
        else audioManager.abandonAudioFocus(focusListener);
    }

    private void listenForNoisyAudio() {
        if (noisyReceiverRegistered) return;
        noisyReceiver = new BroadcastReceiver() {
            @Override public void onReceive(Context context, Intent intent) {
                if (AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(intent.getAction())) {
                    keepFocusDuringTransient = false;
                    notifyListeners("audioFocus", new JSObject().put("state", "noisy"));
                }
            }
        };
        IntentFilter filter = new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
        if (Build.VERSION.SDK_INT >= 33) getContext().registerReceiver(noisyReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        else getContext().registerReceiver(noisyReceiver, filter);
        noisyReceiverRegistered = true;
    }

    private Bitmap decodeArtworkDataUrl(String dataUrl) {
        if (dataUrl == null || dataUrl.isEmpty()) return null;
        try {
            int comma = dataUrl.indexOf(',');
            String b64 = comma >= 0 ? dataUrl.substring(comma + 1) : dataUrl;
            byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
            if (bytes == null || bytes.length == 0) return null;
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(bytes, 0, bytes.length, bounds);
            int maxDim = Math.max(bounds.outWidth, bounds.outHeight);
            int sample = 1;
            while (maxDim / sample > 512) sample *= 2;
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = sample;
            return BitmapFactory.decodeByteArray(bytes, 0, bytes.length, opts);
        } catch (Exception ignored) {
            return null;
        }
    }

    @Override
    public void handleOnDestroy() {
        if (activeInstance == this) activeInstance = null;
        if (noisyReceiverRegistered && noisyReceiver != null) {
            try { getContext().unregisterReceiver(noisyReceiver); } catch (IllegalArgumentException ignored) {}
            noisyReceiverRegistered = false;
        }
        abandonFocusInternal();
        MusicPlaybackService.setMediaContext(null, null);
        MusicPlaybackService.stop(getContext());
        if (session != null) { session.release(); session = null; }
        super.handleOnDestroy();
    }

    private MediaSession sesi() {
        if (session != null) return session;
        session = new MediaSession(getContext(), "HaraMusic");
        session.setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS | MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS);
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { kirimAksi("play", null); }
            @Override public void onPause() { kirimAksi("pause", null); }
            @Override public void onStop() { kirimAksi("stop", null); }
            @Override public void onSkipToPrevious() { kirimAksi("previous", null); }
            @Override public void onSkipToNext() { kirimAksi("next", null); }
            @Override public void onSeekTo(long position) { kirimAksi("seekTo", position); }
            @Override public void onRewind() { kirimAksi("rewind", null); }
            @Override public void onFastForward() { kirimAksi("forward", null); }
        });

        Intent buka = getContext().getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (buka != null) {
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
            PendingIntent pending = PendingIntent.getActivity(getContext(), 8201, buka, flags);
            session.setSessionActivity(pending);
        }
        return session;
    }

    private String getPackageName() {
        return getContext().getPackageName();
    }

    private void kirimAksi(String action, Long positionMs) {
        JSObject data = new JSObject().put("action", action);
        if (positionMs != null) data.put("positionMs", positionMs);
        notifyListeners("mediaAction", data);
    }

    @PluginMethod
    public void requestAudioFocus(PluginCall call) {
        boolean granted = requestFocusInternal();
        call.resolve(new JSObject().put("granted", granted));
    }

    @PluginMethod
    public void abandonAudioFocus(PluginCall call) {
        abandonFocusInternal();
        call.resolve();
    }

    @PluginMethod
    public void update(PluginCall call) {
        try {
            activeInstance = this;
            MediaSession media = sesi();
            JSObject data = call.getData();
            String title = data.optString("title", "Musik");
            String artist = data.optString("artist", "Hara");
            String album = data.optString("album", "Musik");
            String state = data.optString("state", "paused");
            long durationMs = Math.max(0, data.optLong("durationMs", 0L));
            long positionMs = Math.max(0, data.optLong("positionMs", 0L));
            float playbackRate = (float) Math.max(0.1, Math.min(4.0, data.optDouble("playbackRate", 1.0)));
            boolean usesMediaElement = data.optBoolean("usesMediaElement", false);

            boolean artworkChanged = false;
            if (data.has("artwork")) {
                String artData = data.optString("artwork", "");
                String key = artData.length() + ":" + (artData.length() > 32 ? artData.substring(0, 32) : artData);
                if (!key.equals(lastArtworkKey)) {
                    lastArtworkKey = key;
                    lastArtworkBitmap = decodeArtworkDataUrl(artData);
                    artworkChanged = true;
                }
            }

            MediaMetadata.Builder meta = new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
                .putString(MediaMetadata.METADATA_KEY_ALBUM, album)
                .putString(MediaMetadata.METADATA_KEY_DISPLAY_TITLE, title)
                .putString(MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE, artist)
                .putLong(MediaMetadata.METADATA_KEY_DURATION, durationMs);
            if (lastArtworkBitmap != null && !lastArtworkBitmap.isRecycled()) {
                meta.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, lastArtworkBitmap);
            }
            media.setMetadata(meta.build());

            long actions = PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE
                | PlaybackState.ACTION_STOP | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS
                | PlaybackState.ACTION_SEEK_TO | PlaybackState.ACTION_FAST_FORWARD | PlaybackState.ACTION_REWIND;
            int playbackState = "playing".equals(state) ? PlaybackState.STATE_PLAYING
                : "buffering".equals(state) ? PlaybackState.STATE_BUFFERING
                : PlaybackState.STATE_PAUSED;
            media.setPlaybackState(new PlaybackState.Builder()
                .setActions(actions)
                .setState(playbackState, positionMs, playbackState == PlaybackState.STATE_PLAYING ? playbackRate : 0f)
                .build());
            media.setActive(true);
            MusicPlaybackService.setMediaContext(media.getSessionToken(), lastArtworkBitmap);

            if ("playing".equals(state)) {
                keepFocusDuringTransient = false;
                listenForNoisyAudio();
                if (!playbackServiceRunning || !servicePlaying || artworkChanged
                    || !title.equals(serviceTitle) || !artist.equals(serviceArtist)) {
                    MusicPlaybackService.start(getContext(), title, artist, true);
                    playbackServiceRunning = true;
                    servicePlaying = true;
                    serviceTitle = title;
                    serviceArtist = artist;
                }
                /* Mode streaming (<audio> WebView) mengelola audio focus lewat Chromium WebView;
                   jangan meminta focus ganda dari MusicControlsPlugin karena bentrok dengan WebView
                   dan memicu AUDIOFOCUS_LOSS yang otomatis mem-pause lagu. */
                if (usesMediaElement) {
                    if (hasAudioFocus) abandonFocusInternal();
                } else if (!hasAudioFocus) {
                    if (!requestFocusInternal()) notifyListeners("audioFocus", new JSObject().put("state", "denied"));
                }
            } else if ("buffering".equals(state)) {
                /* Transisi muat/ganti lagu: pertahankan AudioFocus & ForegroundService agar
                   tidak jatuh-bangun dan tidak memutus pemutaran yang segera dimulai. */
                serviceTitle = title;
                serviceArtist = artist;
            } else {
                if (!keepFocusDuringTransient) {
                    abandonFocusInternal();
                    if (playbackServiceRunning) MusicPlaybackService.stop(getContext());
                    playbackServiceRunning = false;
                    servicePlaying = false;
                }
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Kontrol media Android tidak dapat diperbarui", e);
        }
    }

    @PluginMethod
    public void clear(PluginCall call) {
        try {
            keepFocusDuringTransient = false;
            abandonFocusInternal();
            lastArtworkKey = "";
            lastArtworkBitmap = null;
            MusicPlaybackService.setMediaContext(null, null);
            if (playbackServiceRunning) MusicPlaybackService.stop(getContext());
            playbackServiceRunning = false;
            servicePlaying = false;
            if (session != null) {
                session.setPlaybackState(new PlaybackState.Builder().setState(PlaybackState.STATE_NONE, 0, 0f).build());
                session.setActive(false);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Kontrol media Android tidak dapat dihentikan", e);
        }
    }
}
