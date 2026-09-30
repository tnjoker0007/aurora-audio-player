/* ==========================================================================
   TJ PLAYER CONTROLLER — NOW PLAYING & POWERAMP GESTURE ENGINE
   Supported Gestures on Album Deck:
   • Swipe Left  -> Next Track
   • Swipe Right -> Previous Track
   • Swipe Up    -> Open Music Library
   • Swipe Down  -> Open 20-Band Equalizer
   • Double Tap  -> Toggle Play / Pause
   ========================================================================== */

import { UIComponents } from "../ui/UIComponents.js";

export class PlayerController {
  constructor(audioEngine, queueManager, viewManager) {
    this.audioEngine = audioEngine;
    this.queueManager = queueManager;
    this.viewManager = viewManager;
    
    this.canvas = document.getElementById("waveformCanvas");
    this.ctx = this.canvas ? this.canvas.getContext("2d") : null;
    this.isScrubbing = false;

    this.initCanvas();
    this.bindEvents();
    this.bindArtworkGestures();
    this.startLoop();
  }

  initCanvas() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * (window.devicePixelRatio || 1);
    this.canvas.height = rect.height * (window.devicePixelRatio || 1);
  }

  bindEvents() {
    const btnPlayPause = document.getElementById("btnPlayPause");
    const miniPlayPause = document.getElementById("miniPlayPause");
    
    const togglePlay = () => this.audioEngine.togglePlayPause();
    if (btnPlayPause) btnPlayPause.addEventListener("click", togglePlay);
    if (miniPlayPause) miniPlayPause.addEventListener("click", togglePlay);

    const btnNext = document.getElementById("btnNext");
    const miniNext = document.getElementById("miniNext");
    const btnPrev = document.getElementById("btnPrev");

    if (btnNext) btnNext.addEventListener("click", () => this.next());
    if (miniNext) miniNext.addEventListener("click", () => this.next());
    if (btnPrev) btnPrev.addEventListener("click", () => this.prev());

    // Waveform seekbar scrubbing
    if (this.canvas) {
      this.canvas.addEventListener("pointerdown", (e) => {
        this.isScrubbing = true;
        this.handleSeekEvent(e);
      });
      window.addEventListener("pointermove", (e) => {
        if (this.isScrubbing) this.handleSeekEvent(e);
      });
      window.addEventListener("pointerup", () => {
        this.isScrubbing = false;
      });
    }
  }

  // POWERAMP GESTURE CONTROLS (Swipe Left/Right/Up/Down + Double-Tap)
  bindArtworkGestures() {
    const deck = document.getElementById("artworkDeck");
    if (!deck) return;

    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTime = 0;
    let lastTapTime = 0;

    deck.style.touchAction = "none";
    deck.style.cursor = "grab";

    deck.addEventListener("pointerdown", (e) => {
      touchStartX = e.clientX;
      touchStartY = e.clientY;
      touchStartTime = Date.now();
      deck.style.transition = "none";
    });

    deck.addEventListener("pointermove", (e) => {
      if (touchStartTime === 0) return;
      const dx = e.clientX - touchStartX;
      if (Math.abs(dx) > 8) {
        deck.style.transform = `translateX(${dx * 0.35}px) scale(0.985)`;
      }
    });

    const handlePointerEnd = (e) => {
      if (touchStartTime === 0) return;
      const dx = e.clientX - touchStartX;
      const dy = e.clientY - touchStartY;
      touchStartTime = 0;

      deck.style.transition = "transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1)";
      deck.style.transform = "translateX(0) scale(1)";

      // Check double-tap
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      if (absX < 12 && absY < 12) {
        const now = Date.now();
        if (now - lastTapTime < 320) {
          this.audioEngine.togglePlayPause();
          UIComponents.showToast("Double-Tap: Play/Pause");
          lastTapTime = 0;
          return;
        }
        lastTapTime = now;
      }

      // Check swipes
      if (absX > 45 && absX > absY * 1.15) {
        if (dx < 0) {
          this.next();
          UIComponents.showToast("Swipe Left: Next Track");
        } else {
          this.prev();
          UIComponents.showToast("Swipe Right: Previous Track");
        }
      } else if (absY > 50 && absY > absX * 1.15) {
        if (dy < 0) {
          if (this.viewManager) this.viewManager.switchView("library");
          UIComponents.showToast("Swipe Up: Music Library");
        } else {
          if (this.viewManager) this.viewManager.switchView("equalizer");
          UIComponents.showToast("Swipe Down: 20-Band Equalizer");
        }
      }
    };

    deck.addEventListener("pointerup", handlePointerEnd);
    deck.addEventListener("pointercancel", handlePointerEnd);
  }

  handleSeekEvent(e) {
    if (!this.canvas || !this.audioEngine.duration) return;
    const rect = this.canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const pct = x / rect.width;
    const targetSec = pct * this.audioEngine.duration;
    this.audioEngine.seekTo(targetSec);
  }

  next() {
    const nextTrack = this.queueManager.getNextTrack();
    if (nextTrack) this.audioEngine.playTrack(nextTrack);
  }

  prev() {
    const prevTrack = this.queueManager.getPrevTrack();
    if (prevTrack) this.audioEngine.playTrack(prevTrack);
  }

  updateTrackUI(track) {
    if (!track) return;

    const npTitle = document.getElementById("npTitle");
    const npArtistAlbum = document.getElementById("npArtistAlbum");
    const npArtwork = document.getElementById("npArtwork");
    
    const miniTitle = document.getElementById("miniTitle");
    const miniArtist = document.getElementById("miniArtist");
    const miniArtwork = document.getElementById("miniArtwork");

    if (npTitle) npTitle.innerText = track.title || "Unknown Title";
    if (npArtistAlbum) npArtistAlbum.innerText = `${track.artist || "Unknown Artist"} • ${track.album || "Unknown Album"}`;
    if (npArtwork) UIComponents.renderTrackArtwork(track, npArtwork);

    if (miniTitle) miniTitle.innerText = track.title || "Unknown Title";
    if (miniArtist) miniArtist.innerText = track.artist || "Unknown Artist";
    if (miniArtwork) UIComponents.renderTrackArtwork(track, miniArtwork);
  }

  updatePlaybackUI(isPlaying) {
    const svgPlay = document.getElementById("svgPlay");
    const svgPause = document.getElementById("svgPause");
    
    if (svgPlay && svgPause) {
      if (isPlaying) {
        svgPlay.style.display = "none";
        svgPause.style.display = "block";
      } else {
        svgPlay.style.display = "block";
        svgPause.style.display = "none";
      }
    }
  }

  updateProgress(posSec, durSec) {
    const formatTime = (s) => {
      if (isNaN(s) || s < 0) return "0:00";
      const m = Math.floor(s / 60);
      const sec = Math.floor(s % 60);
      return `${m}:${sec < 10 ? "0" : ""}${sec}`;
    };

    const currentTime = document.getElementById("currentTime");
    const durationTime = document.getElementById("durationTime");
    const miniProgressLine = document.getElementById("miniProgressLine");

    if (currentTime) currentTime.innerText = formatTime(posSec);
    if (durationTime) durationTime.innerText = formatTime(durSec);

    const pct = durSec > 0 ? (posSec / durSec) * 100 : 0;
    if (miniProgressLine) miniProgressLine.style.width = `${pct}%`;

    this.drawWaveform(pct / 100);
  }

  drawWaveform(progressPct) {
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    
    this.ctx.clearRect(0, 0, w, h);
    
    const bars = 60;
    const barWidth = w / bars;
    
    for (let i = 0; i < bars; i++) {
      const pct = i / bars;
      const amp = 0.3 + 0.6 * Math.abs(Math.sin(i * 0.2) * Math.cos(i * 0.35));
      const barH = amp * h;
      const x = i * barWidth;
      const y = (h - barH) / 2;

      this.ctx.fillStyle = pct <= progressPct ? "#06b6d4" : "#1a1532";
      this.ctx.fillRect(x + 1, y, barWidth - 2, barH);
    }
  }

  startLoop() {
    setInterval(() => {
      this.audioEngine.updatePlaybackState();
    }, 500);

    this.audioEngine.onStateChange = (isPlaying, track) => {
      this.updatePlaybackUI(isPlaying);
      if (track) this.updateTrackUI(track);
    };

    this.audioEngine.onProgress = (posSec, durSec) => {
      this.updateProgress(posSec, durSec);
    };
  }
}
