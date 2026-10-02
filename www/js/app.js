/* ==========================================================================
   TJ AUDIO PLAYER — MASTER APPLICATION ENTRY POINT
   Reference Architecture: Poweramp v1013 Independent Re-implementation
   ========================================================================== */

import { TJRotaryKnob } from "./ui/TJRotaryKnob.js";
import { UIComponents } from "./ui/UIComponents.js";
import { ViewManager } from "./ui/ViewManager.js";
import { AudioEngine } from "./audio/AudioEngine.js";
import { Equalizer } from "./audio/Equalizer.js";
import { EqualizerController } from "./equalizer/EqualizerController.js";
import { LibraryManager } from "./library/LibraryManager.js";
import { PlayerController } from "./player/PlayerController.js";
import { QueueManager } from "./player/QueueManager.js";
import { SleepTimerController } from "./player/SleepTimerController.js";
import { SearchController } from "./search/SearchController.js";
import { AudioVisualizer } from "./visualizer/AudioVisualizer.js";
import { SettingsController } from "./settings/SettingsController.js";

document.addEventListener("DOMContentLoaded", async () => {
  console.log("[TJ] Initializing Reference-Faithful TJ Audio Player Shell...");

  // 1. Core Controllers
  const viewManager = new ViewManager();
  const audioEngine = new AudioEngine();
  const queueManager = new QueueManager();
  const equalizer = new Equalizer(audioEngine);
  const equalizerController = new EqualizerController(equalizer, audioEngine);
  const playerController = new PlayerController(audioEngine, queueManager, viewManager);

  // 2. Hardware Rotary Knobs (True Angular atan2 Tracking)
  const knobs = {};
  document.querySelectorAll(".tj-knob").forEach((el) => {
    const param = el.dataset.param;
    knobs[param] = new TJRotaryKnob(el, (p, val) => {
      console.log(`[RotaryKnob] ${p} -> ${val}`);
      if (p === "bass") {
        audioEngine.setNativeBass(val);
        const elVal = document.getElementById("valBass");
        if (elVal) elVal.innerText = `${Math.round(val)}%`;
      } else if (p === "treble") {
        audioEngine.setNativeTreble(val);
        const elVal = document.getElementById("valTreble");
        if (elVal) elVal.innerText = `${Math.round(val)}%`;
      } else if (p === "balance") {
        audioEngine.setNativeBalance(val);
        const elVal = document.getElementById("valBalance");
        if (elVal) elVal.innerText = val === 0 ? "0.00" : (val / 100).toFixed(2);
      } else if (p === "stereo") {
        audioEngine.setNativeStereoWidth(val);
        const elVal = document.getElementById("valStereoExpand");
        if (elVal) elVal.innerText = `${Math.round(val)}%`;
      } else if (p === "volume") {
        const normalized = val / 100;
        if (audioEngine.player) {
          audioEngine.player.volume = normalized;
        }
        const elVal = document.getElementById("valMasterVolume");
        if (elVal) elVal.innerText = `${Math.round(val)}%`;
      } else if (p === "tempo") {
        const elVal = document.getElementById("valTempo");
        if (elVal) elVal.innerText = `${val.toFixed(2)}x`;
      } else if (p === "damp") {
        const elVal = document.getElementById("valDamp");
        if (elVal) elVal.innerText = (val / 100).toFixed(2);
      } else if (p === "filter") {
        const elVal = document.getElementById("valFilter");
        if (elVal) elVal.innerText = (val / 100).toFixed(2);
      } else if (p === "fade") {
        const elVal = document.getElementById("valFade");
        if (elVal) elVal.innerText = (val / 100).toFixed(2);
      } else if (p === "predelay") {
        const elVal = document.getElementById("valPreDelay");
        if (elVal) elVal.innerText = (val / 100).toFixed(2);
      } else if (p === "predelaymix") {
        const elVal = document.getElementById("valPreDelayMix");
        if (elVal) elVal.innerText = (val / 100).toFixed(2);
      } else if (p === "size") {
        const elVal = document.getElementById("valSize");
        if (elVal) elVal.innerText = (val / 100).toFixed(2);
      } else if (p === "mix") {
        const elVal = document.getElementById("valReverbMix");
        if (elVal) elVal.innerText = (val / 100).toFixed(2);
      }
    });
  });

  window.tjQueueManager = queueManager;
  window.tjViewManager = viewManager;

  // 3. Library Manager
  const libraryManager = new LibraryManager(
    audioEngine,
    queueManager,
    viewManager,
    (selectedTrack, trackList) => {
      queueManager.setQueue(trackList, trackList.indexOf(selectedTrack));
      audioEngine.playTrack(selectedTrack);
      viewManager.switchView("player");
    },
    (track) => {
      UIComponents.showToast(`Selected: ${track.title}`);
    }
  );
  await libraryManager.loadLibrary();

  // If there are tracks in library, initialize queue
  if (libraryManager.tracks.length > 0) {
    queueManager.setQueue(libraryManager.tracks, 0);
    if (!audioEngine.currentTrack) {
      audioEngine.currentTrack = libraryManager.tracks[0];
    }
  }

  // 4. Sleep Timer Controller (Photo 5 & 6 Parity)
  const sleepTimerController = new SleepTimerController(audioEngine, playerController);

  // 5. Search Controller
  const searchController = new SearchController(libraryManager, audioEngine, queueManager, viewManager);

  // 5. Fullscreen Visualizer
  const audioVisualizer = new AudioVisualizer(audioEngine);
  const fsVisCanvas = document.getElementById("fullscreenVisualizerCanvas");
  if (fsVisCanvas) {
    audioVisualizer.setCanvas(fsVisCanvas);
  }
  window.tjAudioVisualizer = audioVisualizer;

  const btnVisNext = document.getElementById("btnVisModeNext");
  if (btnVisNext) {
    btnVisNext.addEventListener("click", () => {
      const mode = audioVisualizer.nextMode();
      const titleEl = document.getElementById("visModeTitle");
      if (titleEl) titleEl.innerText = `${mode} (60 FPS)`;
    });
  }

  // 6. Settings Controller (Sub-pages & Options Parity)
  const settingsController = new SettingsController(audioEngine, libraryManager, viewManager, audioVisualizer);
  window.tjSettingsController = settingsController;

  // 6. Handle Android Hardware Back Button
  window.addEventListener("popstate", () => {
    viewManager.handleBack();
  });

  // Bridge Back Event if on Capacitor
  if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
    window.Capacitor.Plugins.App.addListener("backButton", () => {
      const handled = viewManager.handleBack();
      if (!handled) {
        window.Capacitor.Plugins.App.minimizeApp();
      }
    });
  }

  console.log("[TJ] TJ Audio Player successfully initialized and ready.");
});
