package id.hara.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.media.session.MediaSession;
import android.os.Build;
import android.os.IBinder;

/** Foreground service pemutaran musik dengan notifikasi MediaStyle & tombol kontrol resmi Android. */
public final class MusicPlaybackService extends Service {
    public static final String ACTION_START = "id.hara.app.music.START";
    public static final String ACTION_STOP = "id.hara.app.music.STOP";
    public static final String ACTION_PREV = "id.hara.app.music.PREV";
    public static final String ACTION_TOGGLE = "id.hara.app.music.TOGGLE";
    public static final String ACTION_NEXT = "id.hara.app.music.NEXT";

    private static final String CHANNEL = "hara_music_playback";
    private static final int NOTIFICATION_ID = 8202;

    private static volatile MediaSession.Token sessionToken = null;
    private static volatile Bitmap currentArtwork = null;
    private static volatile boolean currentPlaying = true;
    private static volatile String currentTitle = "Musik";
    private static volatile String currentArtist = "Hara";

    public static void setMediaContext(MediaSession.Token token, Bitmap artwork) {
        sessionToken = token;
        currentArtwork = artwork;
    }

    public static void start(Context context, String title, String artist) {
        start(context, title, artist, true);
    }

    public static void start(Context context, String title, String artist, boolean playing) {
        currentTitle = (title == null || title.isEmpty()) ? "Musik" : title;
        currentArtist = (artist == null || artist.isEmpty()) ? "Hara" : artist;
        currentPlaying = playing;
        Intent intent = new Intent(context, MusicPlaybackService.class)
            .setAction(ACTION_START)
            .putExtra("title", currentTitle)
            .putExtra("artist", currentArtist)
            .putExtra("playing", playing);
        if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent);
        else context.startService(intent);
    }

    public static void stop(Context context) {
        context.stopService(new Intent(context, MusicPlaybackService.class));
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    private PendingIntent actionIntent(String action, int reqCode) {
        Intent i = new Intent(this, MusicPlaybackService.class).setAction(action);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getService(this, reqCode, i, flags);
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? ACTION_START : intent.getAction();
        if (ACTION_STOP.equals(action)) {
            currentPlaying = false;
            if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE);
            else stopForeground(true);
            stopSelf(startId);
            return START_NOT_STICKY;
        }
        if (ACTION_PREV.equals(action)) {
            MusicControlsPlugin.dispatchServiceAction("previous");
            return START_NOT_STICKY;
        }
        if (ACTION_NEXT.equals(action)) {
            MusicControlsPlugin.dispatchServiceAction("next");
            return START_NOT_STICKY;
        }
        if (ACTION_TOGGLE.equals(action)) {
            MusicControlsPlugin.dispatchServiceAction(currentPlaying ? "pause" : "play");
            return START_NOT_STICKY;
        }

        createChannel();
        String title = intent == null ? currentTitle : intent.getStringExtra("title");
        String artist = intent == null ? currentArtist : intent.getStringExtra("artist");
        boolean playing = intent == null ? currentPlaying : intent.getBooleanExtra("playing", true);
        if (title == null || title.isEmpty()) title = "Musik";
        if (artist == null || artist.isEmpty()) artist = "Hara";
        currentTitle = title;
        currentArtist = artist;
        currentPlaying = playing;

        Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent pending = launch == null ? null : PendingIntent.getActivity(this, 8202, launch,
            PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));

        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
            ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);

        builder.setSmallIcon(playing ? android.R.drawable.ic_media_play : android.R.drawable.ic_media_pause)
            .setContentTitle(title)
            .setContentText(artist)
            .setCategory(Notification.CATEGORY_TRANSPORT)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setOngoing(playing)
            .setContentIntent(pending);

        if (currentArtwork != null && !currentArtwork.isRecycled()) {
            builder.setLargeIcon(currentArtwork);
        }

        builder.addAction(new Notification.Action.Builder(
            android.R.drawable.ic_media_previous, "Sebelumnya", actionIntent(ACTION_PREV, 8211)).build());
        builder.addAction(new Notification.Action.Builder(
            playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
            playing ? "Jeda" : "Putar",
            actionIntent(ACTION_TOGGLE, 8212)).build());
        builder.addAction(new Notification.Action.Builder(
            android.R.drawable.ic_media_next, "Berikutnya", actionIntent(ACTION_NEXT, 8213)).build());

        Notification.MediaStyle mediaStyle = new Notification.MediaStyle()
            .setShowActionsInCompactView(0, 1, 2);
        if (sessionToken != null) {
            mediaStyle.setMediaSession(sessionToken);
        }
        builder.setStyle(mediaStyle);

        Notification notification = builder.build();
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTIFICATION_ID, notification, android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
        return START_NOT_STICKY;
    }

    @Override public void onDestroy() {
        currentPlaying = false;
        super.onDestroy();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null || manager.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Pemutaran Musik", NotificationManager.IMPORTANCE_LOW);
        ch.setShowBadge(false);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        manager.createNotificationChannel(ch);
    }
}
