/* ==========================================================================
   TJ UI COMPONENTS — HELPER UTILITIES & ARTWORK PIPELINE
   ========================================================================== */

export class UIComponents {
  static getLogoPath() {
    return "assets/tj_logo.png";
  }

  static renderTrackArtwork(track, element) {
    if (!element) return;
    
    let artUrl = null;
    if (track && track.artwork) {
      artUrl = track.artwork;
    } else if (track && track.artworkPath) {
      if (window.Capacitor && window.Capacitor.convertFileSrc) {
        artUrl = window.Capacitor.convertFileSrc(track.artworkPath);
      } else {
        artUrl = track.artworkPath;
      }
    } else if (track && track.artworkUri) {
      if (window.Capacitor && window.Capacitor.convertFileSrc) {
        artUrl = window.Capacitor.convertFileSrc(track.artworkUri);
      } else {
        artUrl = track.artworkUri;
      }
    } else if (track && track.artworkUrl) {
      artUrl = track.artworkUrl;
    } else if (track && track.albumArt) {
      artUrl = track.albumArt;
    }
    
    if (artUrl) {
      element.src = artUrl;
    } else {
      element.src = UIComponents.getLogoPath();
      // On-demand fetch if track is on native device
      if (track && (track.id || track.uri)) {
        UIComponents.fetchArtLazy(track, element);
      }
    }

    element.onerror = () => {
      element.src = UIComponents.getLogoPath();
    };
  }

  static _artFetchCache = new Map();

  static async fetchArtLazy(track, element) {
    const key = track.id || track.uri;
    if (!key) return;
    if (UIComponents._artFetchCache.has(key)) {
      const cached = UIComponents._artFetchCache.get(key);
      if (cached && element) {
        element.src = cached;
      }
      return;
    }

    UIComponents._artFetchCache.set(key, null); // mark in-flight

    try {
      const plugin = window.TJAudioPlayer || (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.TJAudioPlayer);
      if (plugin && typeof plugin.getArtwork === "function") {
        const res = await plugin.getArtwork({
          id: track.id ? String(track.id) : "",
          uri: track.uri || "",
          dataPath: track.dataPath || "",
          albumId: track.albumId || 0
        });

        let targetSrc = null;
        if (res && res.artworkPath) {
          track.artworkPath = res.artworkPath;
          targetSrc = window.Capacitor && window.Capacitor.convertFileSrc ? window.Capacitor.convertFileSrc(res.artworkPath) : res.artworkPath;
        } else if (res && res.artwork) {
          track.artwork = res.artwork;
          targetSrc = res.artwork;
        }

        if (targetSrc) {
          UIComponents._artFetchCache.set(key, targetSrc);
          if (element) element.src = targetSrc;
        }
      }
    } catch (e) {
      // Keep TJ logo
    }
  }

  static showToast(message) {
    let toast = document.getElementById("tjToast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "tjToast";
      toast.style.position = "fixed";
      toast.style.bottom = "80px";
      toast.style.left = "50%";
      toast.style.transform = "translateX(-50%)";
      toast.style.background = "rgba(18, 14, 36, 0.95)";
      toast.style.border = "1px solid #06b6d4";
      toast.style.color = "#f8fafc";
      toast.style.padding = "8px 16px";
      toast.style.borderRadius = "20px";
      toast.style.fontSize = "0.82rem";
      toast.style.zIndex = "2000";
      toast.style.boxShadow = "0 4px 16px rgba(6, 182, 212, 0.3)";
      toast.style.transition = "opacity 0.3s ease";
      document.body.appendChild(toast);
    }
    toast.innerText = message;
    toast.style.opacity = "1";
    toast.style.display = "block";
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.style.opacity = "0";
      setTimeout(() => { toast.style.display = "none"; }, 300);
    }, 2000);
  }

  static openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add("active");
  }

  static closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove("active");
  }
}
