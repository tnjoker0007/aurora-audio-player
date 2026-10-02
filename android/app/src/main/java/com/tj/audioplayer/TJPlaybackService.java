package com.tj.audioplayer;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Binder;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import androidx.annotation.Nullable;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.audio.AudioProcessor;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.audio.AudioSink;
import androidx.media3.exoplayer.audio.DefaultAudioSink;
import androidx.media3.session.MediaSession;
import androidx.media3.session.MediaSessionService;
import java.util.List;

public class TJPlaybackService extends MediaSessionService {

    private ExoPlayer player;
    private MediaSession mediaSession;
    private TJNativeAudioProcessor nativeAudioProcessor;
    private final IBinder binder = new LocalBinder();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    public class LocalBinder extends Binder {
        public TJPlaybackService getService() {
            return TJPlaybackService.this;
        }
    }

    private void runOnMainThread(Runnable runnable) {
        if (Looper.myLooper() == Looper.getMainLooper()) {
            runnable.run();
        } else {
            mainHandler.post(runnable);
        }
    }

    public interface PlaybackListener {
        void onTrackEnded();
    }

    private PlaybackListener playbackListener;

    public void setPlaybackListener(PlaybackListener listener) {
        this.playbackListener = listener;
    }

    @Override
    public void onCreate() {
        super.onCreate();

        nativeAudioProcessor = new TJNativeAudioProcessor();

        DefaultAudioSink audioSink = new DefaultAudioSink.Builder(this)
                .setAudioProcessors(new AudioProcessor[] { nativeAudioProcessor })
                .build();

        DefaultRenderersFactory renderersFactory = new DefaultRenderersFactory(this) {
            @Override
            protected AudioSink buildAudioSink(
                    Context context,
                    boolean enableFloatOutput,
                    boolean enableAudioTrackPlaybackParams) {
                return audioSink;
            }
        };

        AudioAttributes audioAttributes = new AudioAttributes.Builder()
                .setUsage(C.USAGE_MEDIA)
                .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
                .build();

        player = new ExoPlayer.Builder(this, renderersFactory)
                .setAudioAttributes(audioAttributes, true)
                .setHandleAudioBecomingNoisy(true)
                .build();

        player.addListener(new androidx.media3.common.Player.Listener() {
            @Override
            public void onPlaybackStateChanged(int playbackState) {
                if (playbackState == androidx.media3.common.Player.STATE_ENDED) {
                    if (playbackListener != null) {
                        playbackListener.onTrackEnded();
                    }
                }
            }
        });

        mediaSession = new MediaSession.Builder(this, player).build();
    }

    public TJNativeAudioProcessor getNativeAudioProcessor() {
        return nativeAudioProcessor;
    }

    @Nullable
    @Override
    public MediaSession onGetSession(MediaSession.ControllerInfo controllerInfo) {
        return mediaSession;
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        super.onBind(intent);
        return binder;
    }

    public void playUri(String uriString, String title, String artist, String album) {
        runOnMainThread(() -> {
            if (player == null) return;

            MediaMetadata metadata = new MediaMetadata.Builder()
                    .setTitle(title)
                    .setArtist(artist)
                    .setAlbumTitle(album)
                    .build();

            MediaItem mediaItem = new MediaItem.Builder()
                    .setUri(Uri.parse(uriString))
                    .setMediaMetadata(metadata)
                    .build();

            player.setMediaItem(mediaItem);
            player.prepare();
            player.play();
        });
    }

    public void setQueueAndPlay(List<MediaItem> items, int startIndex) {
        runOnMainThread(() -> {
            if (player == null) return;
            player.setMediaItems(items, startIndex, 0);
            player.prepare();
            player.play();
        });
    }

    public void pause() {
        runOnMainThread(() -> {
            if (player != null) player.pause();
        });
    }

    public void resume() {
        runOnMainThread(() -> {
            if (player != null) player.play();
        });
    }

    public void seekTo(long positionMs) {
        runOnMainThread(() -> {
            if (player != null) player.seekTo(positionMs);
        });
    }

    public void skipNext() {
        runOnMainThread(() -> {
            if (player != null && player.hasNextMediaItem()) {
                player.seekToNextMediaItem();
            }
        });
    }

    public void skipPrevious() {
        runOnMainThread(() -> {
            if (player != null && player.hasPreviousMediaItem()) {
                player.seekToPreviousMediaItem();
            }
        });
    }

    public boolean isPlaying() {
        return player != null && player.isPlaying();
    }

    public long getCurrentPosition() {
        return player != null ? player.getCurrentPosition() : 0;
    }

    public long getDuration() {
        long dur = player != null ? player.getDuration() : 0;
        return dur < 0 ? 0 : dur;
    }

    public ExoPlayer getPlayer() {
        return player;
    }

    public int getAudioSessionId() {
        return player != null ? player.getAudioSessionId() : 0;
    }

    @Override
    public void onDestroy() {
        runOnMainThread(() -> {
            if (mediaSession != null) {
                mediaSession.release();
                mediaSession = null;
            }
            if (player != null) {
                player.release();
                player = null;
            }
        });
        super.onDestroy();
    }
}
