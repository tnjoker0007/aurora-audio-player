# TJ Reference Feature Matrix
**Reference Target:** Poweramp v1013 (`com.maxmpz.audioplayer` / `TJ.apk` reference repack)  
**Implementation Target:** TJ Audio Player (`com.tj.audioplayer` in `aurora-audio-player`)  
**Architecture:** Independent Android Media3 + 64-bit Float PCM DSP + Capacitor Hybrid Shell

---

## 1. Top-Level Screen Structure & Navigation

The reference application uses a 4-Primary Screen architecture anchored by a persistent bottom dock and mini-player:

| Screen Name | Purpose / Viewport | Core Controls & Features | Navigation / Gestures |
| :--- | :--- | :--- | :--- |
| **1. Now Playing** | Main player deck displaying high-resolution artwork, track title, artist/album, seekbar, and hardware rotary knobs. | Play/Pause, Next, Previous, Shuffle, Repeat, Favorite (Heart), Seekbar with Waveform peaks, 5 Rotary Knobs (Preamp, Bass, Treble, Balance, Stereo Width), Specs badge. | • Swipe Left: Next Track<br>• Swipe Right: Prev Track<br>• Swipe Up: Open Library<br>• Swipe Down: Open Equalizer<br>• Double-tap: Play/Pause toggle |
| **2. Library** | Hierarchical music browser querying local storage and Android MediaStore. | Search bar, Subtabs (Songs, Albums, Artists, Folders, Genres, Playlists, Favorites, Recently Added), Rescan button, Multi-select, Context actions. | Tap track to play; Tap subtab to filter; Long-press row for track context actions sheet. |
| **3. Equalizer & Tone** | Audiophile DSP control center with illuminated graphic faders and tone knobs. | Master DSP toggle switch, Preset selector, AutoEQ profile loader, A/B toggle, 20-band biquad faders, Preamp fader, Bass/Treble shelves, Limiter. | Vertical drag on faders; Horizontal scroll for 20 bands; Tap preset chip to apply curve. |
| **4. More & Tools** | Central hub for secondary functions, dialogs, visualizer, and settings tree. | Up Next Queue card, DSP Presets card, AutoEQ database card, 60FPS Visualizer card, Synchronized Lyrics card, Technical Specs modal card, Sleep Timer card, Settings Tree. | Tap card to open modal sheet or switch to corresponding subsystem. |

---

## 2. Rotary Knobs Specification (From Reference `RoundKnob.smali`)

The reference implementation uses real angular/rotary tracking (`Math.atan2`) rather than planar up/down dragging:

| Knob Name | Functional Domain | Range | Default | Unit / Steps | Visual Feedback |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Preamp** | Master gain attenuation/boost | `-12.0 dB` to `+12.0 dB` | `0.0 dB` | 0.1 dB step | Active cyan arc, white indicator line, dB label |
| **Bass** | Low-shelf tone filter (80 Hz) | `-12.0 dB` to `+12.0 dB` | `0.0 dB` | 0.1 dB step | Active purple arc, rotary needle, dB label |
| **Treble** | High-shelf tone filter (10 kHz) | `-12.0 dB` to `+12.0 dB` | `0.0 dB` | 0.1 dB step | Active magenta arc, rotary needle, dB label |
| **Balance** | Left/Right channel pan | `-100% (L)` to `+100% (R)` | `0 (Center)` | 1% step | Center detent tick mark, L/R/Center label |
| **Width** | Stereo soundstage expander | `0% (Mono)` to `200% (Wide)` | `100% (Stereo)`| 1% step | 100% standard mark, percentage label |

### Angular Touch Interaction Model:
1. Touch Down: Compute `theta_0 = atan2(y - cy, x - cx)`.
2. Touch Move: Compute `theta = atan2(y - cy, x - cx)`.
3. Delta Tracking: `delta = theta - theta_last` (normalized across $\pm\pi$ boundary).
4. Value Conversion: Clockwise ($\Delta\theta > 0$) increases value; Counter-clockwise ($\Delta\theta < 0$) decreases value.
5. No jump on touch-down: Value changes strictly proportional to cumulative angular delta.

---

## 3. Audio & DSP Pipeline Specification

| Component | Reference Behavior | Independent TJ Implementation |
| :--- | :--- | :--- |
| **Master DSP Switch** | Hardware bypass of all tone, EQ, and limiter stages. | Connected to `TJNativeAudioProcessor.setMasterEnabled()`. |
| **20-Band Equalizer** | ISO 1/3-octave center frequencies (31Hz to 16kHz). | 20 independent biquad peaking filters operating on 64-bit float PCM buffers. |
| **AutoEQ Database** | Parametric target curves for headphone models. | Embedded AutoEQ profiles (Sennheiser HD600, Sony WH-1000XM5, Apple AirPods Max, Flat Target). |
| **Audio Routing** | Detection of Speaker, Wired Headset, Bluetooth A2DP, USB DAC. | `TJRouteDetector` monitoring audio manager route changes with live event emission. |
| **Audio Becoming Noisy** | Pauses playback when headphones are disconnected. | Native `setHandleAudioBecomingNoisy(true)` on Media3 ExoPlayer instance. |
| **Foreground Service** | Notification playback controls and lockscreen widget. | `TJPlaybackService` bound as `MediaSessionService` with active `MediaSession`. |

---

## 4. Visualizer Specification

| Mode | Observable Reference Behavior | TJ Visualizer Engine |
| :--- | :--- | :--- |
| **1. Neon Spectrum** | 48-64 vertical gradient bars with gravity-driven floating peak caps. | 48 bars with linear gradient (`#06b6d4` to `#ec4899` to `#8b5cf6`), gravity falling peak lines. |
| **2. Milkdrop Cyber Tunnel** | Hyperspace 3D starfield with rotating concentric pulsing neon rings. | Particle starfield warping inward/outward with beat-reactive radius expansion and angular spin. |
| **3. Circular HUD** | Circular radar-style oscilloscope with frequency needles radiating outward. | Dynamic radial canvas drawing 72 spokes with central reactive ring. |
| **4. Neon Waveform** | Multi-harmonic oscilloscope wave with high-glow beam. | Two-pass bezier wave rendering with ambient neon glow and sharp forefront line. |

---

## 5. Library & Queue Specification

| Feature | Reference Behavior | Independent TJ Implementation |
| :--- | :--- | :--- |
| **Media Scanner** | Background scan of device storage via MediaStore. | Native `TJMediaScanner` querying `MediaStore.Audio.Media.EXTERNAL_CONTENT_URI`. |
| **Filtering** | Subtabs: Songs, Albums, Artists, Folders, Genres, Playlists, Favorites, Recent. | In-memory reactive filtering with real-time text query search. |
| **Rescan** | Manual button to re-read files from Android filesystem. | `#btnRescanLibrary` wired to `TJMediaScanner` via Capacitor plugin. |
| **Up Next Queue** | Queue sheet with Add Next, Play Now, Clear Queue, and reordering. | `QueueManager` with full state persistence in `localStorage`. |
| **Shuffle / Repeat** | Off / All / Single Song repeat; Pseudo-random shuffle. | Dedicated transport toggles with visual neon indicators and toast confirmations. |
