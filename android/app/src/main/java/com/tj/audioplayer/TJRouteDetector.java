package com.tj.audioplayer;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import com.getcapacitor.JSObject;

public class TJRouteDetector {

    private static final String TAG = "TJ_ROUTE";

    public interface RouteChangeListener {
        void onRouteChanged(JSObject routeInfo);
    }

    private final Context context;
    private final AudioManager audioManager;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private RouteChangeListener listener;
    private AudioDeviceCallback audioDeviceCallback;
    private BroadcastReceiver routeBroadcastReceiver;
    private boolean isRegistered = false;

    public TJRouteDetector(Context context) {
        this.context = context.getApplicationContext();
        this.audioManager = (AudioManager) this.context.getSystemService(Context.AUDIO_SERVICE);
    }

    public void startMonitoring(RouteChangeListener listener) {
        this.listener = listener;
        if (isRegistered) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            audioDeviceCallback = new AudioDeviceCallback() {
                @Override
                public void onAudioDevicesAdded(AudioDeviceInfo[] addedDevices) {
                    Log.d(TAG, "Audio devices added");
                    notifyRouteChanged();
                }

                @Override
                public void onAudioDevicesRemoved(AudioDeviceInfo[] removedDevices) {
                    Log.d(TAG, "Audio devices removed");
                    notifyRouteChanged();
                }
            };
            audioManager.registerAudioDeviceCallback(audioDeviceCallback, mainHandler);
        }

        // Broadcast receiver fallback / complement for headset plug & noisy actions
        routeBroadcastReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                String action = intent.getAction();
                Log.d(TAG, "Received route broadcast: " + action);
                notifyRouteChanged();
            }
        };

        IntentFilter filter = new IntentFilter();
        filter.addAction(AudioManager.ACTION_HEADSET_PLUG);
        filter.addAction(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
        filter.addAction("android.bluetooth.device.action.ACL_CONNECTED");
        filter.addAction("android.bluetooth.device.action.ACL_DISCONNECTED");
        this.context.registerReceiver(routeBroadcastReceiver, filter);

        isRegistered = true;
        Log.d(TAG, "Route monitoring started");
    }

    public void stopMonitoring() {
        if (!isRegistered) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && audioDeviceCallback != null) {
            audioManager.unregisterAudioDeviceCallback(audioDeviceCallback);
        }
        if (routeBroadcastReceiver != null) {
            try {
                context.unregisterReceiver(routeBroadcastReceiver);
            } catch (Exception ignored) {}
        }
        isRegistered = false;
        Log.d(TAG, "Route monitoring stopped");
    }

    private void notifyRouteChanged() {
        mainHandler.postDelayed(() -> {
            JSObject routeInfo = getOutputRouteInfo();
            if (listener != null) {
                listener.onRouteChanged(routeInfo);
            }
        }, 300); // 300ms debounce to allow hardware routing state to settle
    }

    public JSObject getOutputRouteInfo() {
        JSObject info = new JSObject();
        String routeType = "SPEAKER";
        String deviceName = "";
        String deviceAddress = "";
        String manufacturer = "";
        String productName = "";
        int deviceId = 0;
        int typeCode = AudioDeviceInfo.TYPE_BUILTIN_SPEAKER;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && audioManager != null) {
            AudioDeviceInfo[] devices = audioManager.getDevices(AudioManager.GET_DEVICES_OUTPUTS);
            AudioDeviceInfo selectedDevice = findActiveOutputDevice(devices);

            if (selectedDevice != null) {
                typeCode = selectedDevice.getType();
                deviceId = selectedDevice.getId();

                CharSequence nameSeq = selectedDevice.getProductName();
                if (nameSeq != null && nameSeq.length() > 0) {
                    productName = nameSeq.toString();
                    deviceName = productName;
                }

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    String addr = selectedDevice.getAddress();
                    if (addr != null && !addr.equals("02:00:00:00:00:00")) {
                        deviceAddress = addr;
                    }
                }

                routeType = mapDeviceTypeToRouteCategory(typeCode);

                if (deviceName.isEmpty()) {
                    deviceName = getDefaultDeviceNameForCategory(routeType);
                }
            }
        } else if (audioManager != null) {
            if (audioManager.isBluetoothA2dpOn()) {
                routeType = "BLUETOOTH";
                deviceName = "Bluetooth Audio";
            } else if (audioManager.isWiredHeadsetOn()) {
                routeType = "WIRED";
                deviceName = "Wired Headphones";
            } else {
                routeType = "SPEAKER";
                deviceName = "Phone Speaker";
            }
        }

        info.put("routeType", routeType);
        info.put("deviceName", deviceName.isEmpty() ? "Not exposed by Android" : deviceName);
        info.put("deviceAddress", deviceAddress);
        info.put("manufacturer", manufacturer);
        info.put("productName", productName);
        info.put("deviceId", deviceId);
        info.put("typeCode", typeCode);

        Log.d(TAG, "Current Output Route -> Category: " + routeType + ", Device: " + deviceName + ", Address: " + deviceAddress);
        return info;
    }

    private AudioDeviceInfo findActiveOutputDevice(AudioDeviceInfo[] devices) {
        if (devices == null || devices.length == 0) return null;

        // Priority resolution: USB > Bluetooth > Wired > HDMI > Speaker > Other
        AudioDeviceInfo usbDev = null;
        AudioDeviceInfo btDev = null;
        AudioDeviceInfo wiredDev = null;
        AudioDeviceInfo hdmiDev = null;
        AudioDeviceInfo speakerDev = null;
        AudioDeviceInfo otherDev = null;

        for (AudioDeviceInfo dev : devices) {
            int type = dev.getType();

            if (type == AudioDeviceInfo.TYPE_USB_DEVICE ||
                type == AudioDeviceInfo.TYPE_USB_HEADSET ||
                type == AudioDeviceInfo.TYPE_USB_ACCESSORY) {
                usbDev = dev;
            } else if (type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP ||
                       type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO ||
                       (Build.VERSION.SDK_INT >= 26 && type == AudioDeviceInfo.TYPE_BLE_HEADSET) ||
                       (Build.VERSION.SDK_INT >= 26 && type == AudioDeviceInfo.TYPE_BLE_SPEAKER) ||
                       (Build.VERSION.SDK_INT >= 28 && type == AudioDeviceInfo.TYPE_HEARING_AID)) {
                btDev = dev;
            } else if (type == AudioDeviceInfo.TYPE_WIRED_HEADSET ||
                       type == AudioDeviceInfo.TYPE_WIRED_HEADPHONES ||
                       type == AudioDeviceInfo.TYPE_LINE_ANALOG ||
                       (Build.VERSION.SDK_INT >= 26 && type == AudioDeviceInfo.TYPE_AUX_LINE)) {
                wiredDev = dev;
            } else if (type == AudioDeviceInfo.TYPE_HDMI ||
                       type == AudioDeviceInfo.TYPE_HDMI_ARC ||
                       (Build.VERSION.SDK_INT >= 31 && type == AudioDeviceInfo.TYPE_HDMI_EARC)) {
                hdmiDev = dev;
            } else if (type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER ||
                       (Build.VERSION.SDK_INT >= 24 && type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER_SAFE) ||
                       type == AudioDeviceInfo.TYPE_TELEPHONY) {
                speakerDev = dev;
            } else {
                otherDev = dev;
            }
        }

        if (usbDev != null) return usbDev;
        if (btDev != null) return btDev;
        if (wiredDev != null) return wiredDev;
        if (hdmiDev != null) return hdmiDev;
        if (speakerDev != null) return speakerDev;
        return otherDev;
    }

    private String mapDeviceTypeToRouteCategory(int typeCode) {
        switch (typeCode) {
            case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER:
            case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER_SAFE:
            case AudioDeviceInfo.TYPE_TELEPHONY:
                return "SPEAKER";

            case AudioDeviceInfo.TYPE_WIRED_HEADSET:
            case AudioDeviceInfo.TYPE_WIRED_HEADPHONES:
            case AudioDeviceInfo.TYPE_LINE_ANALOG:
            case AudioDeviceInfo.TYPE_AUX_LINE:
                return "WIRED";

            case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP:
            case AudioDeviceInfo.TYPE_BLUETOOTH_SCO:
            case AudioDeviceInfo.TYPE_BLE_HEADSET:
            case AudioDeviceInfo.TYPE_BLE_SPEAKER:
            case AudioDeviceInfo.TYPE_HEARING_AID:
                return "BLUETOOTH";

            case AudioDeviceInfo.TYPE_USB_DEVICE:
            case AudioDeviceInfo.TYPE_USB_HEADSET:
            case AudioDeviceInfo.TYPE_USB_ACCESSORY:
                return "USB";

            case AudioDeviceInfo.TYPE_HDMI:
            case AudioDeviceInfo.TYPE_HDMI_ARC:
            case AudioDeviceInfo.TYPE_HDMI_EARC:
                return "HDMI";

            default:
                return "OTHER";
        }
    }

    private String getDefaultDeviceNameForCategory(String category) {
        switch (category) {
            case "SPEAKER": return "Phone Speaker";
            case "WIRED": return "Wired Headphones";
            case "BLUETOOTH": return "Bluetooth Audio Device";
            case "USB": return "USB DAC";
            case "HDMI": return "HDMI Audio Output";
            default: return "Audio Device";
        }
    }
}
