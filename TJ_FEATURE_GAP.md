# TJ Feature Gap Analysis: Reference vs Independent TJ

| Feature | Reference (Poweramp Repack) | TJ Current | Missing | Priority | Implementation Plan |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Rotary Knobs** | True 360° circular angular tracking (`Math.atan2`). Clockwise = up, Counter-clockwise = down. | Previous: Vertical dragging (`TJKnob.js`). | **True angular rotary tracking, circular tick marks, active arc**. | **P0** | Build `TJRotaryKnob.js` with `Math.atan2` delta accumulation and visual SVG rotation. |
| **Up Next Queue Sheet** | Interactive modal showing active track queue, order, and remove actions. | Previous: Card clicked switched view to nowplaying. | **Interactive Queue Sheet modal with track list**. | **P1** | Add `#modalQueue` sheet populated dynamically from `queueManager.queue`. |
| **Rescan Library** | Immediate re-index of audio storage from UI. | Implemented via `#btnRescanLibrary`. | None. | **P0** | Completed (`TJMediaScanner` via Capacitor). |
| **Shuffle & Repeat** | Shuffle toggle; Repeat mode (Off / All / Track). | Implemented via `PlayerController`. | None. | **P0** | Completed with visual active state. |
| **State Persistence** | Restores last track and position on launch. | Implemented via `localStorage`. | None. | **P0** | Completed (`restoreLastPlaybackState()`). |
| **Visualizer Modes** | 60FPS Neon Spectrum, Cyber Tunnel, Radial HUD, Waveform. | Implemented in `Modes.js` & `AudioVisualizer.js`. | None. | **P0** | Completed with mode cycling & fullscreen modal. |
| **Gestures** | Swipe on artwork for track skipping & navigation. | Implemented in `PlayerController.js`. | None. | **P0** | Completed (Left/Right/Up/Down/Double-Tap). |
| **Audio Routing** | Detection of Speaker, Bluetooth, Wired, USB DAC. | Implemented via `TJRouteDetector.java`. | None. | **P1** | Live event monitoring active. |
| **Noise-Free Unplug** | Pauses audio when headphones unplugged. | Implemented in `TJPlaybackService.java`. | None. | **P0** | `setHandleAudioBecomingNoisy(true)`. |
| **License Model** | Trial period countdown, Google Play billing verification. | Free & Unrestricted Lifetime Edition. | None (Intentional by design). | **P0** | 100% genuine independent ownership. |
