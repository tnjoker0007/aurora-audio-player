package com.tj.audioplayer;

import android.Manifest;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import java.io.File;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
        name = "TJAudioPlayer",
        permissions = {
                @Permission(strings = {Manifest.permission.READ_MEDIA_AUDIO}, alias = "media_audio"),
                @Permission(strings = {Manifest.permission.READ_EXTERNAL_STORAGE}, alias = "storage"),
                @Permission(strings = {Manifest.permission.POST_NOTIFICATIONS}, alias = "notifications")
        }
)
public class TJAudioPlayerPlugin extends Plugin {

    private TJPlaybackService playbackService;
    private boolean isBound = false;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private TJRouteDetector routeDetector;

    private final ServiceConnection serviceConnection = new ServiceConnection() {
        @Override
        public void onServiceConnected(ComponentName name, IBinder service) {
            TJPlaybackService.LocalBinder binder = (TJPlaybackService.LocalBinder) service;
            playbackService = binder.getService();
            isBound = true;
            if (playbackService != null) {
                playbackService.setPlaybackListener(() -> {
                    notifyListeners("trackEnded", new JSObject());
                });
            }
        }

        @Override
        public void onServiceDisconnected(ComponentName name) {
            isBound = false;
            playbackService = null;
        }
    };

    @Override
    public void load() {
        super.load();
        mainHandler.post(() -> {
            Intent intent = new Intent(getContext(), TJPlaybackService.class);
            getContext().startService(intent);
            getContext().bindService(intent, serviceConnection, Context.BIND_AUTO_CREATE);

            routeDetector = new TJRouteDetector(getContext());
            routeDetector.startMonitoring(routeInfo -> {
                notifyListeners("outputRouteChanged", routeInfo);
            });
        });
    }

    @Override
    protected void handleOnDestroy() {
        if (routeDetector != null) {
            routeDetector.stopMonitoring();
        }
        super.handleOnDestroy();
    }

    @PluginMethod
    public void getOutputRouteInfo(PluginCall call) {
        mainHandler.post(() -> {
            if (routeDetector != null) {
                call.resolve(routeDetector.getOutputRouteInfo());
            } else {
                TJRouteDetector tempDetector = new TJRouteDetector(getContext());
                call.resolve(tempDetector.getOutputRouteInfo());
            }
        });
    }

    @PluginMethod
    public void checkPermissions(PluginCall call) {
        boolean granted = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            granted = (getContext().checkSelfPermission(Manifest.permission.READ_MEDIA_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED);
        } else {
            granted = (getContext().checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) == android.content.pm.PackageManager.PERMISSION_GRANTED);
        }

        if (granted) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            call.resolve(ret);
        } else {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                requestPermissionForAlias("media_audio", call, "permissionCallback");
            } else {
                requestPermissionForAlias("storage", call, "permissionCallback");
            }
        }
    }

    @PermissionCallback
    private void permissionCallback(PluginCall call) {
        boolean granted = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            granted = (getContext().checkSelfPermission(Manifest.permission.READ_MEDIA_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED);
        } else {
            granted = (getContext().checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) == android.content.pm.PackageManager.PERMISSION_GRANTED);
        }
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void scanLibrary(PluginCall call) {
        new Thread(() -> {
            JSArray tracks = TJMediaScanner.scanLocalAudio(getContext());
            JSObject ret = new JSObject();
            ret.put("tracks", tracks);
            call.resolve(ret);
        }).start();
    }

    @PluginMethod
    public void getArtwork(PluginCall call) {
        String uriStr = call.getString("uri");
        String dataPath = call.getString("dataPath");
        long albumId = call.getData().optLong("albumId", -1L);
        String trackId = call.getString("id");

        new Thread(() -> {
            File cacheDir = new File(getContext().getCacheDir(), "albumart");
            long id = -1;
            if (trackId != null && trackId.startsWith("native_")) {
                try { id = Long.parseLong(trackId.substring(7)); } catch (Exception ignored) {}
            } else if (trackId != null) {
                try { id = Long.parseLong(trackId); } catch (Exception ignored) {}
            }

            File trkFile = id >= 0 ? new File(cacheDir, "trk_" + id + ".jpg") : null;
            JSObject ret = new JSObject();

            if (trkFile != null && trkFile.exists() && trkFile.length() > 0) {
                ret.put("artworkPath", trkFile.getAbsolutePath());
                call.resolve(ret);
                return;
            }

            Uri contentUri = (uriStr != null && !uriStr.isEmpty()) ? Uri.parse(uriStr) : null;
            if (trkFile != null) {
                String extracted = TJMediaScanner.extractArtworkToFile(getContext(), contentUri, dataPath, albumId, trkFile);
                if (extracted != null) {
                    ret.put("artworkPath", extracted);
                    call.resolve(ret);
                    return;
                }
            }

            String artwork = TJMediaScanner.extractArtworkAsBase64(getContext(), contentUri, dataPath, albumId);
            ret.put("artwork", artwork);
            call.resolve(ret);
        }).start();
    }

    @PluginMethod
    public void playTrack(PluginCall call) {
        String uri = call.getString("uri");
        String title = call.getString("title", "Unknown Title");
        String artist = call.getString("artist", "Unknown Artist");
        String album = call.getString("album", "Unknown Album");

        mainHandler.post(() -> {
            if (uri != null && isBound && playbackService != null) {
                playbackService.playUri(uri, title, artist, album);
                JSObject ret = new JSObject();
                ret.put("success", true);
                call.resolve(ret);
            } else {
                call.reject("Service not bound or invalid URI");
            }
        });
    }

    @PluginMethod
    public void pause(PluginCall call) {
        mainHandler.post(() -> {
            if (isBound && playbackService != null) {
                playbackService.pause();
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void resume(PluginCall call) {
        mainHandler.post(() -> {
            if (isBound && playbackService != null) {
                playbackService.resume();
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void seekTo(PluginCall call) {
        Double posSec = call.getDouble("positionSeconds");
        mainHandler.post(() -> {
            if (posSec != null && isBound && playbackService != null) {
                playbackService.seekTo((long) (posSec * 1000));
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void skipNext(PluginCall call) {
        mainHandler.post(() -> {
            if (isBound && playbackService != null) {
                playbackService.skipNext();
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void skipPrevious(PluginCall call) {
        mainHandler.post(() -> {
            if (isBound && playbackService != null) {
                playbackService.skipPrevious();
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void getPlaybackState(PluginCall call) {
        mainHandler.post(() -> {
            JSObject ret = new JSObject();
            if (isBound && playbackService != null) {
                ret.put("isPlaying", playbackService.isPlaying());
                ret.put("currentPosition", playbackService.getCurrentPosition() / 1000.0);
                ret.put("duration", playbackService.getDuration() / 1000.0);
            } else {
                ret.put("isPlaying", false);
                ret.put("currentPosition", 0);
                ret.put("duration", 0);
            }
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void setNativeDSPEnabled(PluginCall call) {
        Boolean enabled = call.getBoolean("enabled", true);
        mainHandler.post(() -> {
            if (isBound && playbackService != null && playbackService.getNativeAudioProcessor() != null) {
                playbackService.getNativeAudioProcessor().setMasterEnabled(enabled);
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void setNativeABMode(PluginCall call) {
        Boolean bypass = call.getBoolean("bypass", false);
        mainHandler.post(() -> {
            if (isBound && playbackService != null && playbackService.getNativeAudioProcessor() != null) {
                playbackService.getNativeAudioProcessor().setABModeBypass(bypass);
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void setNativePreamp(PluginCall call) {
        Double gainDb = call.getDouble("gainDb", 0.0);
        mainHandler.post(() -> {
            if (isBound && playbackService != null && playbackService.getNativeAudioProcessor() != null) {
                playbackService.getNativeAudioProcessor().setPreampGainDb(gainDb.floatValue());
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void setNativeEQBand(PluginCall call) {
        Integer band = call.getInt("band");
        Double gainDb = call.getDouble("gainDb", 0.0);
        mainHandler.post(() -> {
            if (band != null && isBound && playbackService != null && playbackService.getNativeAudioProcessor() != null) {
                playbackService.getNativeAudioProcessor().setEQBand(band, gainDb.floatValue());
                android.util.Log.d("TJ_AUTOEQ", "Native EQ biquad filter updated for band " + band + ": " + gainDb + " dB");
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void setNativeBass(PluginCall call) {
        Double gainDb = call.getDouble("gainDb", 0.0);
        Double cutoff = call.getDouble("cutoff", 80.0);
        mainHandler.post(() -> {
            if (isBound && playbackService != null && playbackService.getNativeAudioProcessor() != null) {
                playbackService.getNativeAudioProcessor().setBassGain(gainDb.floatValue());
                playbackService.getNativeAudioProcessor().setBassCutoff(cutoff.floatValue());
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void setNativeTreble(PluginCall call) {
        Double gainDb = call.getDouble("gainDb", 0.0);
        Double cutoff = call.getDouble("cutoff", 10000.0);
        mainHandler.post(() -> {
            if (isBound && playbackService != null && playbackService.getNativeAudioProcessor() != null) {
                playbackService.getNativeAudioProcessor().setTrebleGain(gainDb.floatValue());
                playbackService.getNativeAudioProcessor().setTrebleCutoff(cutoff.floatValue());
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void setNativeStereoWidth(PluginCall call) {
        Double widthPct = call.getDouble("widthPct", 100.0);
        mainHandler.post(() -> {
            if (isBound && playbackService != null && playbackService.getNativeAudioProcessor() != null) {
                playbackService.getNativeAudioProcessor().setStereoWidth(widthPct.floatValue());
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void setNativeBalance(PluginCall call) {
        Double balancePct = call.getDouble("balancePct", 0.0);
        mainHandler.post(() -> {
            if (isBound && playbackService != null && playbackService.getNativeAudioProcessor() != null) {
                playbackService.getNativeAudioProcessor().setStereoBalance(balancePct.floatValue());
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void setNativeCrossfeed(PluginCall call) {
        Double depthPct = call.getDouble("depthPct", 0.0);
        mainHandler.post(() -> {
            if (isBound && playbackService != null && playbackService.getNativeAudioProcessor() != null) {
                playbackService.getNativeAudioProcessor().setCrossfeedDepth(depthPct.floatValue());
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void setNativeLimiterThreshold(PluginCall call) {
        Double thresholdDb = call.getDouble("thresholdDb", -1.0);
        mainHandler.post(() -> {
            if (isBound && playbackService != null && playbackService.getNativeAudioProcessor() != null) {
                playbackService.getNativeAudioProcessor().setLimiterParams(true, thresholdDb.floatValue());
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void setNativeLoudness(PluginCall call) {
        Boolean enabled = call.getBoolean("enabled", true);
        Double gainDb = call.getDouble("gainDb", 4.0);
        mainHandler.post(() -> {
            if (isBound && playbackService != null && playbackService.getNativeAudioProcessor() != null) {
                playbackService.getNativeAudioProcessor().setLoudnessEnabled(enabled);
                playbackService.getNativeAudioProcessor().setLoudnessGainDb(gainDb.floatValue());
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void setNativeCompressor(PluginCall call) {
        Boolean enabled = call.getBoolean("enabled", true);
        Double thresh = call.getDouble("thresholdDb", -12.0);
        Double ratio = call.getDouble("ratio", 4.0);
        Double attack = call.getDouble("attackMs", 10.0);
        Double release = call.getDouble("releaseMs", 100.0);
        Double makeup = call.getDouble("makeupDb", 0.0);
        mainHandler.post(() -> {
            if (isBound && playbackService != null && playbackService.getNativeAudioProcessor() != null) {
                playbackService.getNativeAudioProcessor().setCompressorParams(
                        enabled, thresh.floatValue(), ratio.floatValue(),
                        attack.floatValue(), release.floatValue(), makeup.floatValue()
                );
            }
            call.resolve();
        });
    }

    @PluginMethod
    public void getNativeAnalyserData(PluginCall call) {
        if (isBound && playbackService != null && playbackService.getNativeAudioProcessor() != null) {
            float[] snapshot = playbackService.getNativeAudioProcessor().getAnalyserSnapshot();
            JSArray arr = new JSArray();
            for (float val : snapshot) {
                try {
                    arr.put((double) val);
                } catch (Exception ignored) {}
            }
            JSObject ret = new JSObject();
            ret.put("waveform", arr);
            call.resolve(ret);
        } else {
            call.reject("Service or DSP processor unavailable");
        }
    }

    @PluginMethod
    public void getSpatializerInfo(PluginCall call) {
        int sampleRate = 48000;
        int channels = 2;
        if (isBound && playbackService != null && playbackService.getNativeAudioProcessor() != null) {
            sampleRate = playbackService.getNativeAudioProcessor().getCurrentSampleRate();
            channels = playbackService.getNativeAudioProcessor().getCurrentChannelCount();
        }
        JSObject ret = TJSpatializerManager.getSpatializerState(getContext(), sampleRate, channels);
        call.resolve(ret);
    }

    @PluginMethod
    public void getAudioSpecs(PluginCall call) {
        mainHandler.post(() -> {
            JSObject ret = new JSObject();
            int sampleRate = 48000;
            int channels = 2;
            int encoding = 2; // PCM 16BIT
            int sessionId = 0;

            if (isBound && playbackService != null) {
                sessionId = playbackService.getAudioSessionId();
                if (playbackService.getNativeAudioProcessor() != null) {
                    sampleRate = playbackService.getNativeAudioProcessor().getCurrentSampleRate();
                    channels = playbackService.getNativeAudioProcessor().getCurrentChannelCount();
                    encoding = playbackService.getNativeAudioProcessor().getCurrentEncoding();
                }
            }

            ret.put("sampleRate", sampleRate);
            ret.put("channels", channels);
            ret.put("channelLayout", TJSpatializerManager.getChannelLayoutName(channels));
            ret.put("encoding", encoding == 4 ? "32-bit Float PCM" : "16-bit Signed PCM");
            ret.put("audioSessionId", sessionId);

            JSObject spatial = TJSpatializerManager.getSpatializerState(getContext(), sampleRate, channels);
            ret.put("spatial", spatial);

            JSObject routeInfo = routeDetector != null ? routeDetector.getOutputRouteInfo() : new TJRouteDetector(getContext()).getOutputRouteInfo();
            ret.put("route", routeInfo);

            call.resolve(ret);
        });
    }
}
