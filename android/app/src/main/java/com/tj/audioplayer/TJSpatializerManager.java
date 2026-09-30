package com.tj.audioplayer;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioDeviceInfo;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.Spatializer;
import android.os.Build;
import com.getcapacitor.JSObject;
import java.lang.reflect.Method;

public class TJSpatializerManager {

    public static JSObject getSpatializerState(Context context, int sampleRate, int channelCount) {
        JSObject info = new JSObject();

        boolean isApi33 = Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU;
        info.put("isApi33Supported", isApi33);

        String channelLayoutName = getChannelLayoutName(channelCount);
        info.put("channelCount", channelCount);
        info.put("channelLayout", channelLayoutName);
        info.put("isMultichannel", channelCount > 2);

        String outputDeviceName = detectOutputDevice(context);
        info.put("outputDevice", outputDeviceName);

        if (isApi33) {
            try {
                AudioManager am = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
                if (am != null) {
                    Spatializer spatializer = am.getSpatializer();
                    boolean available = spatializer.isAvailable();
                    boolean enabled = spatializer.isEnabled();

                    info.put("isAvailable", available);
                    info.put("isEnabled", enabled);

                    // Build AudioFormat & AudioAttributes for spatialization capability query
                    int channelMask = (channelCount == 6) ? AudioFormat.CHANNEL_OUT_5POINT1 :
                            (channelCount == 8) ? AudioFormat.CHANNEL_OUT_7POINT1_SURROUND :
                                    AudioFormat.CHANNEL_OUT_STEREO;

                    AudioFormat format = new AudioFormat.Builder()
                            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                            .setSampleRate(sampleRate > 0 ? sampleRate : 48000)
                            .setChannelMask(channelMask)
                            .build();

                    AudioAttributes attr = new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                            .build();

                    boolean canBeSpatialized = spatializer.canBeSpatialized(attr, format);
                    info.put("canBeSpatialized", canBeSpatialized);

                    // Reflection query for head tracker to support all API 33 variants
                    boolean headTrackingAvailable = false;
                    try {
                        Method mHasHeadTracker = Spatializer.class.getMethod("hasHeadTracker");
                        Object res = mHasHeadTracker.invoke(spatializer);
                        if (res instanceof Boolean) {
                            headTrackingAvailable = (Boolean) res;
                        }
                    } catch (Exception ignored) {}

                    info.put("headTrackingAvailable", headTrackingAvailable);
                    info.put("headTrackingActive", headTrackingAvailable && enabled);

                    String status;
                    if (enabled && canBeSpatialized) {
                        status = "Active";
                    } else if (available) {
                        status = "Available";
                    } else {
                        status = "Not available";
                    }
                    info.put("spatialStatus", status);
                } else {
                    setFallbackSpatialInfo(info);
                }
            } catch (Exception e) {
                setFallbackSpatialInfo(info);
            }
        } else {
            setFallbackSpatialInfo(info);
        }

        return info;
    }

    private static void setFallbackSpatialInfo(JSObject info) {
        info.put("isAvailable", false);
        info.put("isEnabled", false);
        info.put("canBeSpatialized", false);
        info.put("headTrackingAvailable", false);
        info.put("headTrackingActive", false);
        info.put("spatialStatus", "Not supported on Android < 13");
    }

    public static String getChannelLayoutName(int channels) {
        switch (channels) {
            case 1: return "Mono (1.0)";
            case 2: return "Stereo (2.0)";
            case 3: return "2.1 Channel";
            case 4: return "Quadraphonic (4.0)";
            case 6: return "5.1 Surround";
            case 8: return "7.1 Surround / Immersive";
            default:
                if (channels > 8) return channels + " Channel Immersive";
                else if (channels > 2) return channels + " Channel Multichannel";
                return "Stereo (2.0)";
        }
    }

    private static String detectOutputDevice(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                AudioManager am = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
                if (am != null) {
                    AudioDeviceInfo[] devices = am.getDevices(AudioManager.GET_DEVICES_OUTPUTS);
                    for (AudioDeviceInfo dev : devices) {
                        int type = dev.getType();
                        if (type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP || type == 26 /* TYPE_BLE_HEADSET */ || type == 27 /* TYPE_BLE_SPEAKER */) {
                            return "Bluetooth Headphones / Speaker";
                        } else if (type == AudioDeviceInfo.TYPE_WIRED_HEADPHONES || type == AudioDeviceInfo.TYPE_WIRED_HEADSET) {
                            return "Wired Headphones";
                        } else if (type == AudioDeviceInfo.TYPE_USB_DEVICE || type == AudioDeviceInfo.TYPE_USB_HEADSET) {
                            return "USB Audio Device / DAC";
                        } else if (type == AudioDeviceInfo.TYPE_HDMI || type == AudioDeviceInfo.TYPE_HDMI_ARC) {
                            return "HDMI / Passthrough Receiver";
                        }
                    }
                    return "Built-in Speaker";
                }
            } catch (Exception ignored) {}
        }
        return "Android System Output Route";
    }
}
