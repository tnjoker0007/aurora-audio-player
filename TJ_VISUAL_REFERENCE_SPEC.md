# TJ AUDIO PLAYER — VISUAL REFERENCE SPECIFICATION
## Comprehensive Forensic Analysis of Ground Truth Reference (14 Screenshots)

---

### 1. Global Visual Language & Design System

- **Overall Aesthetic**: Audiophile studio hardware meets modern dark mode. Highly dense, functional, technical, dark-matte surfaces with neon accent highlights (Cyan `#00e5ff`, Lime/Neon Green `#00e676`, Electric Pink/Magenta `#ff4081`, Yellow `#ffea00`, Lavender/Purple `#8c7ae6`).
- **Background**: Deep obsidian/midnight navy (`#0d0e15` to `#12131c`), with subtle dynamic radial glow in player and library screens sampled from the current track's album artwork.
- **Surfaces & Cards**: Dark charcoal with subtle borders (`#1c1e27`, `#232530`, borders `rgba(255, 255, 255, 0.08)`).
- **Typography**: Clean, geometric sans-serif (Inter / Roboto). High contrast white primary text (`#ffffff`), muted gray secondary text (`#8a8d9b`), cyan highlight values (`#00e5ff`).
- **Icons**: Minimalist geometric vector icons enclosed in solid colored circles in lists, or clean outlined/solid monochrome/cyan icons on docks.
- **Bottom Navigation Dock**: Sleek black floating dock with 4 cyan icons:
  1. Library (`⊞` 4-square grid)
  2. Equalizer (`ılı` vertical audio bars)
  3. Search (`🔍` magnifying glass)
  4. Menu (`☰` three horizontal lines)
- **Mini-Player Bar**: Docked immediately above the bottom dock whenever navigating away from the main player:
  - Left: Square album artwork thumbnail with rounded corners (~42px)
  - Center: Bold white track title, muted artist/album subtitle
  - Right: Play/Pause button (`▶` / `❚❚`)
  - Bottom: Thin continuous progress line spanning the width.

---

### 2. Screen-by-Screen Specifications

#### Screen A: Main Player (`WhatsApp Image 2026-09-30 at 8.27.57 PM.jpeg`)
- **Artwork Deck**:
  - Full-width squared card with rounded corners (~16px radius).
  - Floating controls inside artwork:
    - Bottom-left: Thumbs Up (`👍`) and Thumbs Down (`👎`) rating icons.
    - Bottom-right: Context menu button (`⋮`).
- **Track Metadata**:
  - Centered bold title pill: "Track Title" in high-legibility bold white text.
  - Subtitle: Artist & Album name in muted light gray.
- **Quick Action Bar**:
  - 4 icons horizontally spaced:
    1. Visualizer mode toggle (audio wave icon)
    2. Sleep Timer (clock icon)
    3. Repeat mode toggle (repeat icon: Off / All / One)
    4. Shuffle toggle (shuffle icon with cyan active state)
- **Audiophile Waveform Seekbar & Playback Controls**:
  - Waveform: Dense bank of vertical white rounded pill bars behind the buttons representing track audio dynamics.
  - Scrubbing indicator with elapsed time ("0:00") on the left and total/remaining time ("4:12") on the right.
  - 5-button horizontal circular playback array:
    1. Category Previous (`|◀◀` in circular lavender/purple button)
    2. Track Previous / Rewind (`◀◀` in circular button)
    3. Center Play/Pause: Giant circular button (~72px) in lavender/purple with bright cyan play triangle (`▶`) or pause bars (`❚❚`).
    4. Track Next / Fast Forward (`▶▶` in circular button)
    5. Category Next (`▶▶|` in circular button)
- **Audio Spec Badge**:
  - Centered pill: `"44.1 KHZ 320 KBPS MP3"` or `"96.0 KHZ 24-BIT FLAC"` in dark capsule with cyan/white text.
- **Bottom Dock**: Library (`⊞`), Equalizer (`ılı`), Search (`🔍`), Menu (`☰`).

---

#### Screen B: Main Equalizer (`WhatsApp Image 2026-09-30 at 8.27.56 PM (1) & (2).jpeg`)
- **Top Tab Bar**:
  - Left: Sliders icon (Graphic EQ - active)
  - Center: Rotary knob icon (Reverb / Tone)
  - Right: Stereo icon `[(o)]` (Stereo / Balance)
- **Preamp Vertical Fader**:
  - Isolated left vertical slider channel with inset track.
  - Oval dark thumb pill with white horizontal line.
  - Text below: `"Preamp"` and dB value in cyan (e.g. `0.0`).
- **Graphic EQ Slider Bank**:
  - 10 high-precision frequency bands: `31`, `62`, `125`, `250`, `500`, `1K`, `2K`, `4K`, `8K`, `16K`.
  - Inset vertical track grooves.
  - Bright neon green vertical bar indicating boost/cut level.
  - Dark oval thumb handles with white center tick.
  - Frequency label (white) and gain value in cyan (e.g. `0.0`) below each slider.
- **Frequency Response Curve Panel**:
  - Horizontal dark pill display.
  - Real-time neon green spline response curve calculating cumulative biquad filter transfer functions.
  - Mode badge below: `"NO DVC EQ 10 TON LMT"`
- **EQ Action Buttons & Knobs**:
  - Left vertical button stack:
    - `[Equ]` (toggle EQ on/off)
    - `[Tone]` (toggle Tone controls on/off)
    - `[Limit]` (toggle Limiter on/off)
  - Center pill: `[Preset]` (opens preset modal)
  - Right button: `⋮` (menu)
  - Rotary Tone Knobs:
    - Left: **Bass** rotary knob with 0% readout and notch.
    - Right: **Treble** rotary knob with 0% readout and notch.
- **Mini-Player & Bottom Nav Dock**.

---

#### Screen C: Stereo & Volume Controls (`WhatsApp Image 2026-09-30 at 8.27.55 PM (2).jpeg`)
- **Top Tab Bar**: Sliders, Stereo `[(o)]` (active).
- **Top Row Knobs**:
  - Left: **Balance** knob (Left/Right balance, 12 o'clock center = 0.00).
  - Right: **Stereo Expand** knob (0% to 100%).
- **Middle Row Controls**:
  - Pill button: `[Tempo]`
  - Center knob: **Speed / Tempo** (1.00x center).
  - Fine adjustment buttons: `+` and `-`.
- **Bottom Row & Volume Knob**:
  - Left pill: `[Mono]`
  - Right pill: `[Reset]`
  - Giant center **Volume Rotary Knob**:
    - Large dark tactile disc.
    - Glowing yellow circular arc showing volume percentage (e.g. 75%).
    - White indicator tick inside.
    - Label `"Volume"` and cyan value `"75%"`.

---

#### Screen D: Reverb & DSP Effects (`WhatsApp Image 2026-09-30 at 8.27.55 PM (1).jpeg`)
- **Top Tab Bar**: Sliders, Knob icon (active).
- **6 Studio Reverb Knobs (2x3 Grid)**:
  1. **Damp** (0.00)
  2. **Filter** (0.00)
  3. **Fade** (0.00)
  4. **Pre-Delay** (0.00)
  5. **Pre-Delay Mix** (0.00)
  6. **Size** (0.00)
- **Pill Buttons Row**:
  - `[Reverb]` (active cyan outline)
  - `[Preset]`
  - `[Save]`
  - `[Reset]`
- **Bottom Master Control**:
  - Large **Mix** rotary knob (dry/wet reverb mix).

---

#### Screen E: Equalizer Preset Selector (`WhatsApp Image 2026-09-30 at 8.27.56 PM.jpeg`)
- **Floating Modal Card**:
  - Search bar: `🔍 Search` with clear button `✕`.
  - Category filter chips: `[User]`, `[Built-in]`, `[AutoEq]`, `[Graphic]`, `[Parametric]`.
  - Filter state chips: `[Assigned]`, `[Device]`, `[✕ Reset filters]`.
  - Preset List Items:
    - User Presets: Graphic (Default Preset) with flat green curve preview and checkmark `✓`.
    - Parametric (Default Preset).
    - Built-in Presets: Bass (with boosted low-end curve preview), Bass & Treble (with V-shape curve preview), Rock, Pop, Jazz, Electronic, Vocal, Acoustic, Classical, Flat.

---

#### Screen F: Library Overview (`WhatsApp Image 2026-09-30 at 8.27.57 PM (1) & (2).jpeg`)
- **Top Header**: Title `"Library"` with context menu button `⋮`.
- **Category List Items with Circular Icon Badges**:
  1. **All Songs** (cyan circle, treble clef)
  2. **Folders** (purple circle, folder icon)
  3. **Folders Hierarchy** (pink circle, nested folder icon)
  4. **Albums** (purple circle, vinyl record icon)
  5. **Artists** (purple circle, microphone icon)
  6. **Album Artists** (pink circle, microphone icon)
  7. **Genres** (cyan circle, guitar icon)
  8. **Years** (cyan circle, 70/90/20 icon)
  9. **Composers** (cyan circle, person icon)
  10. **Playlists** (purple circle, bullet list icon)
  11. **Streams** (purple circle, radio waves icon)
  12. **Queue** (pink circle, double chevron icon with item count, e.g. "2/4")
  13. **Bookmarks** (pink circle, ribbon bookmark icon)
  14. **Most Played** (cyan circle, play button icon)
  15. **Top Rated** (pink circle, thumbs up icon)
  16. **Low Rated** (pink circle, thumbs down icon)
  17. **Recently Played** (pink circle, play clock icon)
  18. **Recently Added** (purple circle, plus icon)
  19. **Long** (purple circle, ellipsis icon)
- **Floating Mini-Player Bar & Bottom Nav Dock**.

---

#### Screen G: Search Screen (`WhatsApp Image 2026-09-30 at 8.27.54 PM (2) & 8.27.55 PM.jpeg`)
- **Search Header Bar**:
  - Magenta search icon `🔍`, text input placeholder `"Search"`, clear icon `✕`.
- **Category Filter Chips**:
  - Horizontal scrolling row: `[All]`, `[Albums]`, `[Artists]`, `[Album Artists]`, `[Folders]`, `[Genres]`.
- **Action Buttons**:
  - `[🔀 Shuffle]`, `[▶ Play]`, `[Select]`, `[⋮ Menu]`.
- **Search History & Live Results**:
  - Search query history items with delete `✕`.
  - "Clear search history" text button.
  - Live filtered track list with instant playback.

---

#### Screen H: Bottom Menu Sheet (`WhatsApp Image 2026-09-30 at 8.27.54 PM (1) & (2).jpeg`)
- **Header**:
  - Replaces old Poweramp branding with **TJ AUDIO PLAYER** (bold geometric logo) and `"Full Version"`.
  - Subtitle: `"Owner: Dinesh Elumalai • Permanent License"`.
- **Menu Options**:
  - **Settings** (gear icon)
  - **Equalizer** (audio bars icon)
  - **Changelog** (zigzag wave icon)
  - **Help / About** (question mark icon)
- **Mini-player & Bottom Nav Dock**.

---

#### Screen I: Settings Hierarchy (`WhatsApp Image 2026-09-30 at 8.27.50 PM & 8.27.50 PM (1).jpeg`)
- **Top Header**: Back arrow `←`, `"Settings"`, Search `🔍`, Close `✕`.
- **License Status Card**:
  - `"TJ Full Version"` (Checkmark icon)
  - Bullet points: Unlocks all features, no trial limitation, lifetime license.
  - Owner: Dinesh Elumalai (`dineshelumalai2006@gmail.com`).
  - Button: `"👍 Lifetime License Active"`.
- **Settings Categories (with matching colored vector icons)**:
  1. **Look and Feel** (Pink double square: skin, player interface, language, notifications)
  2. **Audio** (Pink speaker: crossfade, replay gain, volume, output routing)
  3. **Visualization** (Pink audio bars: faded controls opacity, preset duration, 60fps modes)
  4. **Background** (Cyan book: blur, details, intensity, saturation)
  5. **Album Art** (Purple picture: embedded art, quality, cache cleanup)
  6. **Library** (Cyan folder: rescan, music folders, list, queue options)
  7. **Headset/Bluetooth** (Pink headphones: pause/resume on connection, buttons)
  8. **Lock Screen** (Purple lock: TJ lock screen controls)
  9. **Misc** (Cyan ellipsis: scrobbling, Android Auto, other tweaks)
  10. **About** (Violet wave: version, owner Dinesh Elumalai, changelog)
- **"Other" Section**:
  - Equalizer for external audio players
  - Get Support
  - Export Settings/Data
  - Import Settings/Data
  - Send Errors To Developer (toggle switch)
