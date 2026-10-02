# TJ Settings Feature Matrix & Implementation Plan

| Category | Reference Setting | Current TJ Status | Implementation Plan / Native Hook |
| :--- | :--- | :--- | :--- |
| **1. Look and Feel** | Dark Theme / Accent Colors / Font size | Implemented (Dark Neon Console) | Pure CSS variables (`--bg-primary`, `--accent-purple`, `--accent-cyan`). |
| **2. Audio & Engine** | 64-bit float DSP, Audio Output buffer size, Direct Volume Control | Implemented (Media3 + Custom Processor) | Native ExoPlayer `TJNativeAudioProcessor` using 32/64-bit float buffers. |
| **3. Equalizer & Tone** | 20-band EQ, Bass/Treble cutoffs, Limiter threshold | Implemented | Bi-directional communication between UI faders and native biquad filters. |
| **4. Presets & AutoEQ** | AutoEQ headphone target database, Preset import/export | Implemented | `AutoEQProfiles.js` mapping ISO target curves to the 20-band faders. |
| **5. Library & Scanner** | Music Folders filter, Auto-scan, Ignore short files (<5s) | Implemented | `TJMediaScanner.java` filters files `< 5000ms`, categorizes by parent folder. |
| **6. Artwork & Cache** | High-res art extraction, In-memory cache | Implemented | `TJMediaScanner` extracts embedded APIC tags, caches to `context.getCacheDir()`. |
| **7. Lyrics** | Embedded USLT / LRC synchronized lyrics display | Implemented | `LyricsSynchronizer.js` parses timestamps and highlights active line. |
| **8. Visualizer** | 60FPS modes, Sensitivity, Fullscreen trigger | Implemented | `AudioVisualizer.js` + 4 modes in `Modes.js` reading native FFT analyser data. |
| **9. Sleep Timer** | Sleep timer (15m, 30m, 60m, End of Track) | Implemented | `SleepTimer.js` gradual volume fade-out and pause. |
| **10. About TJ** | App Name, Developer, Owner, License status | Implemented | Displays Dinesh Elumalai (`dineshelumalai2006@gmail.com`), Full Lifetime Unlocked. |
