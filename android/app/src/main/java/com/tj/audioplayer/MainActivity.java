package com.tj.audioplayer;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(TJAudioPlayerPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
