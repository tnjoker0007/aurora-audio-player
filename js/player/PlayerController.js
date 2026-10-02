/* ==========================================================================
   TJ PLAYER CONTROLLER — REFERENCE-FAITHFUL MAIN PLAYER & GESTURES
   Matches Screenshot 12: Artwork deck, thumbs, quick bar, waveform seekbar,
   5-button transport array, format badge, and mini-player synchronization.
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

    // Pseudo-random waveform cache for dense studio bars
    this.barCount = 70;
    this.waveformAmplitudes = [];
    for (let i = 0; i < this.barCount; i++) {
      // Natural music envelope: lower at edges, varied peaks in middle
      const normalizedPos = i / this.barCount;
      const envelope = Math.sin(normalizedPos * Math.PI);
      const amp = 0.2 + 0.8 * envelope * (0.4 + 0.6 * Math.sin(i * 1.7) * Math.cos(i * 0.9));
      this.waveformAmplitudes.push(Math.max(0.15, Math.min(1.0, Math.abs(amp))));
    }

    this.initCanvas();
    this.bindEvents();
    this.bindArtworkGestures();
    this.restoreLastPlaybackState();
    this.startLoop();
  }

  initCanvas() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = (rect.width || 340) * dpr;
    this.canvas.height = (rect.height || 64) * dpr;
  }

  bindEvents() {
    // 1. Play / Pause
    const btnPlayPause = document.getElementById("btnPlayPause");
    const miniPlayBtn = document.getElementById("miniPlayBtn");
    
    const togglePlay = () => this.audioEngine.togglePlayPause();
    if (btnPlayPause) btnPlayPause.addEventListener("click", togglePlay);
    if (miniPlayBtn) miniPlayBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      togglePlay();
    });

    // 2. Track & Category Skipping
    const btnTrackNext = document.getElementById("btnTrackNext");
    const btnTrackPrev = document.getElementById("btnTrackPrev");
    const btnCatNext = document.getElementById("btnCatNext");
    const btnCatPrev = document.getElementById("btnCatPrev");

    if (btnTrackNext) btnTrackNext.addEventListener("click", () => this.next());
    if (btnTrackPrev) btnTrackPrev.addEventListener("click", () => this.prev());
    if (btnCatNext) btnCatNext.addEventListener("click", () => {
      this.nextCategory();
      UIComponents.showToast("Next Category / Album");
    });
    if (btnCatPrev) btnCatPrev.addEventListener("click", () => {
      this.prevCategory();
      UIComponents.showToast("Previous Category / Album");
    });

    // 3. Quick Action Bar: Shuffle, Repeat, Vis, Timer
    const btnQuickShuffle = document.getElementById("btnQuickShuffle");
    if (btnQuickShuffle) {
      btnQuickShuffle.addEventListener("click", () => {
        const isShuff = this.queueManager.toggleShuffle();
        if (isShuff) {
          btnQuickShuffle.classList.add("active-cyan");
          UIComponents.showToast("Shuffle: All Tracks");
        } else {
          btnQuickShuffle.classList.remove("active-cyan");
          UIComponents.showToast("Shuffle: OFF");
        }
      });
    }

    const btnQuickRepeat = document.getElementById("btnQuickRepeat");
    if (btnQuickRepeat) {
      btnQuickRepeat.addEventListener("click", () => {
        const mode = this.queueManager.toggleRepeat();
        if (mode === "all") {
          btnQuickRepeat.classList.add("active-cyan");
          btnQuickRepeat.innerHTML = `<svg viewBox="0 0 24 24"><path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/></svg>`;
          UIComponents.showToast("Repeat: All Songs");
        } else if (mode === "song") {
          btnQuickRepeat.classList.add("active-cyan");
          btnQuickRepeat.innerHTML = `<svg viewBox="0 0 24 24"><path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/><text x="10" y="15" font-size="8" font-weight="bold" fill="currentColor">1</text></svg>`;
          UIComponents.showToast("Repeat: Current Track");
        } else {
          btnQuickRepeat.classList.remove("active-cyan");
          btnQuickRepeat.innerHTML = `<svg viewBox="0 0 24 24"><path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/></svg>`;
          UIComponents.showToast("Repeat: OFF");
        }
      });
    }

    const btnQuickVis = document.getElementById("btnQuickVis");
    if (btnQuickVis) {
      btnQuickVis.addEventListener("click", () => {
        const visModal = document.getElementById("modalVisualizer");
        if (visModal) {
          visModal.style.display = "flex";
          if (window.tjAudioVisualizer) {
            window.tjAudioVisualizer.resize();
            window.tjAudioVisualizer.start();
          }
        }
      });
    }

    const btnVisClose = document.getElementById("btnVisClose");
    if (btnVisClose) {
      btnVisClose.addEventListener("click", () => {
        const visModal = document.getElementById("modalVisualizer");
        if (visModal) {
          visModal.style.display = "none";
          if (window.tjAudioVisualizer) {
            window.tjAudioVisualizer.stop();
          }
        }
      });
    }

    // 4. Track Auto-advance on trackEnded event
    window.addEventListener("tj-track-ended", () => {
      console.log("[PlayerController] Received tj-track-ended -> playing next track");
      this.next();
    });

    // 4. Ratings (Thumbs Up / Down)
    const btnThumbsUp = document.getElementById("btnThumbsUp");
    const btnThumbsDown = document.getElementById("btnThumbsDown");
    if (btnThumbsUp) {
      btnThumbsUp.addEventListener("click", (e) => {
        e.stopPropagation();
        btnThumbsUp.style.color = btnThumbsUp.style.color === "rgb(0, 229, 255)" ? "" : "#00e5ff";
        if (btnThumbsDown) btnThumbsDown.style.color = "";
        UIComponents.showToast(btnThumbsUp.style.color ? "Rated: Thumbs Up 👍" : "Rating Removed");
      });
    }
    if (btnThumbsDown) {
      btnThumbsDown.addEventListener("click", (e) => {
        e.stopPropagation();
        btnThumbsDown.style.color = btnThumbsDown.style.color === "rgb(255, 64, 129)" ? "" : "#ff4081";
        if (btnThumbsUp) btnThumbsUp.style.color = "";
        UIComponents.showToast(btnThumbsDown.style.color ? "Rated: Thumbs Down 👎" : "Rating Removed");
      });
    }

    // 5. Waveform seekbar scrubbing
    const seekContainer = document.getElementById("seekbarContainer");
    if (seekContainer) {
      seekContainer.addEventListener("pointerdown", (e) => {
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

    // Window resize
    window.addEventListener("resize", () => this.initCanvas());
  }

  // GESTURE CONTROLS (Scoped strictly to #artworkDeck)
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
      if (e.target.closest("button")) return;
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

      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      // Double-tap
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

      // Swipes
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
          UIComponents.showToast("Swipe Down: Equalizer");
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

  nextCategory() {
    this.next();
  }

  prevCategory() {
    this.prev();
  }

  startLoop() {
    const render = () => {
      this.updateUI();
      this.drawWaveform();
      requestAnimationFrame(render);
    };
    requestAnimationFrame(render);
  }

  updateUI() {
    const track = this.audioEngine.currentTrack;
    const isPlaying = this.audioEngine.isPlaying;
    const cur = this.audioEngine.currentTime || 0;
    const dur = this.audioEngine.duration || 0;

    // Track Titles
    const titleEl = document.getElementById("npTitle");
    const artistAlbumEl = document.getElementById("npArtistAlbum");
    const miniTitle = document.getElementById("miniTitle");
    const miniSubtitle = document.getElementById("miniSubtitle");

    if (track) {
      const titleStr = track.title || "Unknown Track";
      const subStr = `${track.artist || "Unknown Artist"} - ${track.album || "Unknown Album"}`;
      if (titleEl && titleEl.innerText !== titleStr) titleEl.innerText = titleStr;
      if (artistAlbumEl && artistAlbumEl.innerText !== subStr) artistAlbumEl.innerText = subStr;
      if (miniTitle && miniTitle.innerText !== titleStr) miniTitle.innerText = titleStr;
      if (miniSubtitle && miniSubtitle.innerText !== subStr) miniSubtitle.innerText = subStr;

      // Artwork (only update DOM when track changes to prevent 60fps thrashing)
      const trackKey = track.id || track.uri || track.title;
      if (this.currentRenderedTrackKey !== trackKey) {
        this.currentRenderedTrackKey = trackKey;
        const artEl = document.getElementById("npArtwork");
        const miniArt = document.getElementById("miniArtwork");
        if (artEl) UIComponents.renderTrackArtwork(track, artEl);
        if (miniArt) UIComponents.renderTrackArtwork(track, miniArt);
        if (!track.artwork && !track.artworkPath) {
          this.fetchTrackArtwork(track);
        }
      }

      // Format Pill Badge
      const formatBadge = document.getElementById("npFormatBadge");
      if (formatBadge) {
        const codec = track.codec || "MP3";
        formatBadge.innerText = `44.1 KHZ 320 KBPS ${codec.toUpperCase()}`;
      }
    }

    // Play/Pause Icons
    const playPauseIcon = document.getElementById("playPauseIcon");
    const miniPlayIcon = document.getElementById("miniPlayIcon");
    const playPath = "M8 5v14l11-7z";
    const pausePath = "M6 19h4V5H6v14zm8-14v14h4V5h-4z";

    if (playPauseIcon) {
      const pathEl = playPauseIcon.querySelector("path");
      if (pathEl) pathEl.setAttribute("d", isPlaying ? pausePath : playPath);
    }
    if (miniPlayIcon) {
      const pathEl = miniPlayIcon.querySelector("path");
      if (pathEl) pathEl.setAttribute("d", isPlaying ? pausePath : playPath);
    }

    // Time Badges
    const curEl = document.getElementById("currentTime");
    const durEl = document.getElementById("durationTime");
    if (curEl) curEl.innerText = this.formatTime(cur);
    if (durEl) durEl.innerText = this.formatTime(dur);

    // Mini Progress Fill
    const miniProgressFill = document.getElementById("miniProgressFill");
    if (miniProgressFill && dur > 0) {
      const pct = (cur / dur) * 100;
      miniProgressFill.style.width = `${pct}%`;
    }
  }

  drawWaveform() {
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w === 0 || h === 0) return;

    this.ctx.clearRect(0, 0, w, h);

    const cur = this.audioEngine.currentTime || 0;
    const dur = this.audioEngine.duration || 1;
    const progressPct = Math.max(0, Math.min(1, cur / dur));

    const totalBars = this.barCount;
    const barWidth = (w / totalBars) * 0.65;
    const gap = (w / totalBars) * 0.35;
    const barSlotWidth = barWidth + gap;

    for (let i = 0; i < totalBars; i++) {
      const barX = i * barSlotWidth;
      const barPct = i / totalBars;
      const amp = this.waveformAmplitudes[i] || 0.3;
      const barH = Math.max(6, amp * h * 0.88);
      const barY = (h - barH) / 2;

      // Color: Elapsed = bright white/cyan, Remaining = translucent gray/white
      if (barPct <= progressPct) {
        this.ctx.fillStyle = "#ffffff";
        this.ctx.shadowColor = "rgba(0, 229, 255, 0.4)";
        this.ctx.shadowBlur = 4;
      } else {
        this.ctx.fillStyle = "rgba(255, 255, 255, 0.32)";
        this.ctx.shadowBlur = 0;
      }

      // Draw vertical rounded pill bar
      this.drawRoundedRect(this.ctx, barX, barY, barWidth, barH, barWidth / 2);
    }
  }

  drawRoundedRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    ctx.fill();
  }

  formatTime(sec) {
    if (isNaN(sec) || sec < 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  }

  async fetchTrackArtwork(track) {
    if (!track) return;
    const artEl = document.getElementById("npArtwork");
    const miniArt = document.getElementById("miniArtwork");

    if (this.audioEngine && typeof this.audioEngine.getArtwork === "function") {
      try {
        const res = await this.audioEngine.getArtwork(track);
        if (res) {
          if (res.artwork) track.artwork = res.artwork;
          if (res.artworkPath) track.artworkPath = res.artworkPath;
          if (artEl) UIComponents.renderTrackArtwork(track, artEl);
          if (miniArt) UIComponents.renderTrackArtwork(track, miniArt);
        }
      } catch (err) {
        console.warn("[PlayerController] fetchTrackArtwork error:", err);
      }
    }
  }

  restoreLastPlaybackState() {
    try {
      const saved = localStorage.getItem("tj_last_playback_state");
      if (saved) {
        const state = JSON.parse(saved);
        if (state.track) {
          this.audioEngine.currentTrack = state.track;
        }
      }
    } catch (_) {}
  }
}
