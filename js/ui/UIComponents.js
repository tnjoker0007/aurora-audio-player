/* ==========================================================================
   TJ UI COMPONENTS — HELPER UTILITIES & ARTWORK PIPELINE
   ========================================================================== */

export class UIComponents {
  static renderTrackArtwork(track, element) {
    if (!element) return;
    
    let artUrl = null;
    if (track && track.artworkUrl) {
      artUrl = track.artworkUrl;
    } else if (track && track.albumArt) {
      artUrl = track.albumArt;
    }
    
    if (artUrl) {
      if (window.Capacitor && window.Capacitor.convertFileSrc && artUrl.startsWith("file://")) {
        element.src = window.Capacitor.convertFileSrc(artUrl);
      } else {
        element.src = artUrl;
      }
    } else {
      // SVG Vinyl fallback — NEVER TJ logo as album artwork
      element.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" fill="%23120e24"/><circle cx="100" cy="100" r="80" fill="%230a0614" stroke="%238b5cf6" stroke-width="4"/><circle cx="100" cy="100" r="30" fill="%231a1532" stroke="%2306b6d4" stroke-width="2"/><circle cx="100" cy="100" r="8" fill="%23ec4899"/></svg>';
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
