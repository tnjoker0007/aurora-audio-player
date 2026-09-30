/* ==========================================================================
   TJ AUDIO PLAYER — MASTER ENTRY POINT (POWERAMP V1013 CLASS STRUCTURE)
   ========================================================================== */

import { TJKnob } from "./ui/TJKnob.js";
import { UIComponents } from "./ui/UIComponents.js";
import { ViewManager } from "./ui/ViewManager.js";
import { AudioEngine } from "./audio/AudioEngine.js";
import { Equalizer } from "./audio/Equalizer.js";
import { AutoEQManager } from "./dsp/AutoEQManager.js";
import { RoutePresetManager } from "./dsp/RoutePresetManager.js";
import { LibraryManager } from "./library/LibraryManager.js";
import { PlayerController } from "./player/PlayerController.js";
import { QueueManager } from "./player/QueueManager.js";
import { SleepTimer } from "./player/SleepTimer.js";
import { AudioVisualizer } from "./visualizer/AudioVisualizer.js";

document.addEventListener("DOMContentLoaded", async () => {
  console.log("[TJ] Initializing Poweramp-Mapped Application Shell...");

  // 1. Core Subsystems
  const viewManager = new ViewManager();
  const audioEngine = new AudioEngine();
  const queueManager = new QueueManager();
  const equalizer = new Equalizer(audioEngine);
  const autoEQManager = new AutoEQManager(equalizer);
  const routePresetManager = new RoutePresetManager(equalizer);
  const sleepTimer = new SleepTimer(audioEngine);
  const playerController = new PlayerController(audioEngine, queueManager, viewManager);
  const audioVisualizer = new AudioVisualizer(audioEngine);

  // 2. Hardware Rotary Knobs
  const knobs = {};
  document.querySelectorAll(".tj-knob").forEach((el) => {
    const param = el.dataset.param;
    knobs[param] = new TJKnob(el, (p, val) => {
      console.log(`[Knob] ${p} -> ${val}`);
      if (p === "preamp") {
        equalizer.preampGain = val;
        audioEngine.setNativePreamp(val);
        document.getElementById("valPreamp").innerText = `${val > 0 ? "+" : ""}${val.toFixed(1)} dB`;
      } else if (p === "bass") {
        audioEngine.setNativeBass(val);
        document.getElementById("valBass").innerText = `${val > 0 ? "+" : ""}${val.toFixed(1)} dB`;
      } else if (p === "treble") {
        audioEngine.setNativeTreble(val);
        document.getElementById("valTreble").innerText = `${val > 0 ? "+" : ""}${val.toFixed(1)} dB`;
      } else if (p === "balance") {
        audioEngine.setNativeBalance(val);
        document.getElementById("valBalance").innerText = val === 0 ? "C" : val < 0 ? `L${Math.abs(val)}` : `R${val}`;
      } else if (p === "width") {
        audioEngine.setNativeStereoWidth(val);
        document.getElementById("valWidth").innerText = `${val}%`;
      }
    });
  });

  // 3. Render 20 Illuminated EQ Faders
  equalizer.renderFaders(document.getElementById("eqFadersScroll"));

  // 4. Library & MediaStore Setup
  const libraryManager = new LibraryManager(
    audioEngine,
    (selectedTrack, trackList) => {
      queueManager.setQueue(trackList, trackList.indexOf(selectedTrack));
      audioEngine.playTrack(selectedTrack);
      viewManager.switchView("nowplaying");
    },
    (track) => {
      document.getElementById("contextTitle").innerText = track.title || "Track Actions";
      UIComponents.openModal("modalContextMenu");
    }
  );
  await libraryManager.loadLibrary();

  // Subtab filtering
  document.querySelectorAll(".subtab-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll(".subtab-chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      libraryManager.setSubtab(chip.dataset.subtab);
    });
  });

  const searchInput = document.getElementById("librarySearch");
  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      libraryManager.setSearchQuery(e.target.value);
    });
  }

  // 5. Technical Audio Specs Modal
  const openSpecsModal = async () => {
    const specs = await audioEngine.getAudioSpecs();
    const body = document.getElementById("audioSpecsBody");
    if (body) {
      body.innerHTML = `
        <div style="font-family: monospace; font-size: 0.85rem; display: flex; flex-direction: column; gap: 8px;">
          <div><strong style="color:#06b6d4;">SOURCE:</strong> Local Storage / PCM Stream</div>
          <div><strong style="color:#06b6d4;">DECODER:</strong> Media3 Native Decoder</div>
          <div><strong style="color:#06b6d4;">TJ DSP:</strong> 64-bit Float PCM (20-Band Biquad)</div>
          <div><strong style="color:#06b6d4;">SAMPLE RATE:</strong> ${specs.sampleRate} Hz</div>
          <div><strong style="color:#06b6d4;">CHANNELS:</strong> ${specs.channels} (${specs.channelLayout})</div>
          <div><strong style="color:#06b6d4;">ENCODING:</strong> ${specs.encoding}</div>
          <div><strong style="color:#06b6d4;">OUTPUT ROUTE:</strong> ${specs.route.category} (${specs.route.name})</div>
          <div><strong style="color:#06b6d4;">SPATIALIZER:</strong> ${specs.spatial.spatializerAvailable ? "Available (Android 13+)" : "Stereo Native Direct"}</div>
        </div>
      `;
    }
    UIComponents.openModal("modalAudioInfo");
  };

  document.getElementById("headerSpecsBadge").addEventListener("click", openSpecsModal);
  document.getElementById("btnTabSpecs").addEventListener("click", openSpecsModal);
  document.getElementById("cardSpecs").addEventListener("click", openSpecsModal);

  // 6. 60FPS Visualizer Setup
  const visCanvas = document.getElementById("fullscreenVisualizerCanvas");
  const visModeBadge = document.getElementById("visModeBadge");
  const openVisualizer = () => {
    audioVisualizer.setCanvas(visCanvas);
    if (visModeBadge) visModeBadge.innerText = audioVisualizer.modeDisplayName;
    UIComponents.openModal("modalVisualizer");
    audioVisualizer.start();
  };

  const btnTabVisualizer = document.getElementById("btnTabVisualizer");
  const cardVisualizer = document.getElementById("cardVisualizer");
  if (btnTabVisualizer) btnTabVisualizer.addEventListener("click", openVisualizer);
  if (cardVisualizer) cardVisualizer.addEventListener("click", openVisualizer);

  const cycleVis = () => {
    const newMode = audioVisualizer.cycleMode();
    if (visModeBadge) visModeBadge.innerText = newMode;
    UIComponents.showToast(`Visualizer: ${newMode}`);
  };
  const btnCycleVisMode = document.getElementById("btnCycleVisMode");
  if (btnCycleVisMode) btnCycleVisMode.addEventListener("click", cycleVis);
  if (visModeBadge) visModeBadge.addEventListener("click", cycleVis);

  const closeVisModal = () => {
    audioVisualizer.stop();
  };
  const btnCloseVisualizer = document.getElementById("btnCloseVisualizer");
  if (btnCloseVisualizer) btnCloseVisualizer.addEventListener("click", closeVisModal);

  // 7. Settings Tree & About TJ
  const settingsCategories = [
    "1. Look and Feel (UI & Theme)",
    "2. Audio & Engine",
    "3. Equalizer & Tone",
    "4. Presets & AutoEQ",
    "5. Library & File Scanner",
    "6. Artwork & Cache",
    "7. Lyrics",
    "8. Visualizer",
    "9. Sleep Timer",
    "10. About TJ"
  ];

  const renderSettingsTree = () => {
    const list = document.getElementById("settingsTreeList");
    if (!list) return;
    list.innerHTML = "";
    settingsCategories.forEach((cat) => {
      const item = document.createElement("div");
      item.className = "setting-category-item";
      item.innerHTML = `
        <span style="font-weight: 600; color: #f8fafc;">${cat}</span>
        <span style="color: #06b6d4;">›</span>
      `;
      item.addEventListener("click", () => {
        if (cat.includes("About TJ")) {
          UIComponents.closeModal("modalSettings");
          UIComponents.openModal("modalAbout");
        } else if (cat.includes("Visualizer")) {
          UIComponents.closeModal("modalSettings");
          openVisualizer();
        } else {
          UIComponents.showToast(`Opening ${cat}`);
        }
      });
      list.appendChild(item);
    });
  };
  renderSettingsTree();

  document.getElementById("btnHeaderSettings").addEventListener("click", () => UIComponents.openModal("modalSettings"));
  document.getElementById("cardSettings").addEventListener("click", () => UIComponents.openModal("modalSettings"));

  const brandWrapper = document.querySelector(".brand-wrapper");
  if (brandWrapper) {
    brandWrapper.style.cursor = "pointer";
    brandWrapper.addEventListener("click", () => UIComponents.openModal("modalAbout"));
  }

  // 8. More View Shortcuts
  document.getElementById("cardQueue").addEventListener("click", () => {
    viewManager.switchView("nowplaying");
    UIComponents.showToast("Up Next Queue");
  });
  document.getElementById("cardPresets").addEventListener("click", () => {
    viewManager.switchView("equalizer");
    UIComponents.showToast("Select DSP Preset from Equalizer");
  });
  document.getElementById("cardAutoEQ").addEventListener("click", () => {
    autoEQManager.applyProfile("Sennheiser HD 600");
    UIComponents.showToast("AutoEQ applied: Sennheiser HD 600 Target Curve");
  });

  // 9. Mini-Player Tap & Gesture
  document.getElementById("miniMeta").addEventListener("click", () => {
    viewManager.switchView("nowplaying");
  });

  // 10. Hardware Android Back Button Handler
  if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
    window.Capacitor.Plugins.App.addListener("backButton", () => {
      const handled = viewManager.handleBack();
      if (!handled) {
        window.Capacitor.Plugins.App.minimizeApp();
      }
    });
  }

  console.log("[TJ] App Shell Initialized Successfully!");
});
