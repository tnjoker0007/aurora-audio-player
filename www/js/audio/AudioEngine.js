/* ==========================================================================
   TJ AUDIO ENGINE — NATIVE CAPACITOR PLUGIN BRIDGE & WEB AUDIO FALLBACK
   ========================================================================== */

export class AudioEngine {
  constructor() {
    this.isPlaying = false;
    this.currentPosition = 0;
    this.duration = 0;
    this.currentTrack = null;
    
    this.onStateChange = null;
    this.onProgress = null;
    
    this.initNativeListeners();
  }

  get isCapacitor() {
    return !!(window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.TJAudioPlayer);
  }

  get plugin() {
    return window.Capacitor?.Plugins?.TJAudioPlayer || null;
  }

  initNativeListeners() {
    const p = this.plugin;
    if (p && p.addListener) {
      p.addListener("outputRouteChanged", (routeInfo) => {
        console.log("[AudioEngine] Output route changed:", routeInfo);
      });
      p.addListener("trackEnded", () => {
        console.log("[AudioEngine] Native trackEnded received");
        window.dispatchEvent(new CustomEvent("tj-track-ended"));
      });
    }
  }

  async playTrack(track) {
    this.currentTrack = track;
    if (this.isCapacitor && this.plugin) {
      try {
        await this.plugin.playTrack({
          uri: track.uri || track.path,
          title: track.title || "Unknown Title",
          artist: track.artist || "Unknown Artist",
          album: track.album || "Unknown Album"
        });
        this.isPlaying = true;
      } catch (err) {
        console.error("[AudioEngine] Native playTrack failed:", err);
      }
    } else {
      console.log("[AudioEngine Web Fallback] Playing track:", track.title);
      this.isPlaying = true;
    }
    
    if (this.onStateChange) this.onStateChange(this.isPlaying, this.currentTrack);
  }

  async pause() {
    if (this.isCapacitor && this.plugin) {
      await this.plugin.pause();
    }
    this.isPlaying = false;
    if (this.onStateChange) this.onStateChange(this.isPlaying, this.currentTrack);
  }

  async resume() {
    if (this.isCapacitor && this.plugin) {
      await this.plugin.resume();
    }
    this.isPlaying = true;
    if (this.onStateChange) this.onStateChange(this.isPlaying, this.currentTrack);
  }

  async togglePlayPause() {
    if (this.isPlaying) {
      await this.pause();
    } else {
      if (this.currentTrack) {
        await this.resume();
      }
    }
  }

  async seekTo(seconds) {
    if (this.isCapacitor && this.plugin) {
      await this.plugin.seekTo({ positionSeconds: seconds });
    }
    this.currentPosition = seconds;
  }

  async updatePlaybackState() {
    if (this.isCapacitor && this.plugin) {
      try {
        const state = await this.plugin.getPlaybackState();
        this.isPlaying = state.isPlaying;
        this.currentPosition = state.currentPosition;
        this.duration = state.duration;
      } catch (_) {}
    }
    if (this.onProgress) this.onProgress(this.currentPosition, this.duration);
  }

  // Native DSP Control Bridge
  async setNativeDSPEnabled(enabled) {
    if (this.isCapacitor && this.plugin) {
      await this.plugin.setNativeDSPEnabled({ enabled });
    }
  }

  async setNativeEQEnabled(enabled) {
    if (this.isCapacitor && this.plugin) {
      await this.plugin.setNativeDSPEnabled({ enabled });
    }
  }

  async setNativeABMode(bypass) {
    if (this.isCapacitor && this.plugin) {
      await this.plugin.setNativeABMode({ bypass });
    }
  }

  async setNativePreamp(gainDb) {
    if (this.isCapacitor && this.plugin) {
      await this.plugin.setNativePreamp({ gainDb });
    }
  }

  async setNativeEQBand(band, gainDb) {
    if (this.isCapacitor && this.plugin) {
      await this.plugin.setNativeEQBand({ band, gainDb });
    }
  }

  async setNativeBass(gainPct, cutoff = 80.0) {
    if (this.isCapacitor && this.plugin) {
      const gainDb = (Math.max(0, Math.min(100, gainPct)) / 100.0) * 12.0;
      await this.plugin.setNativeBass({ gainDb, cutoff });
    }
  }

  async setNativeTreble(gainPct, cutoff = 10000.0) {
    if (this.isCapacitor && this.plugin) {
      const gainDb = (Math.max(0, Math.min(100, gainPct)) / 100.0) * 12.0;
      await this.plugin.setNativeTreble({ gainDb, cutoff });
    }
  }

  async setNativeStereoWidth(widthPct) {
    if (this.isCapacitor && this.plugin) {
      await this.plugin.setNativeStereoWidth({ widthPct });
    }
  }

  async setNativeBalance(balancePct) {
    if (this.isCapacitor && this.plugin) {
      await this.plugin.setNativeBalance({ balancePct });
    }
  }

  async getArtwork(track) {
    if (this.isCapacitor && this.plugin && track) {
      try {
        return await this.plugin.getArtwork({
          id: track.id ? String(track.id) : "",
          uri: track.uri || "",
          dataPath: track.dataPath || "",
          albumId: track.albumId || 0
        });
      } catch (e) {
        console.warn("[AudioEngine] getArtwork failed:", e);
      }
    }
    return { artwork: null };
  }

  async getAudioSpecs() {
    if (this.isCapacitor && this.plugin) {
      return await this.plugin.getAudioSpecs();
    }
    return {
      sampleRate: 48000,
      channels: 2,
      channelLayout: "Stereo 2.0",
      encoding: "32-bit Float PCM",
      spatial: { spatializerAvailable: false, headTrackingSupported: false },
      route: { category: "PHONE SPEAKER", name: "Internal Speaker" }
    };
  }
}
