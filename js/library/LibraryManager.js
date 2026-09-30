/* ==========================================================================
   TJ LIBRARY MANAGER — MEDIASTORE SCANNER BRIDGE & TRACK STORAGE
   ========================================================================== */

import { UIComponents } from "../ui/UIComponents.js";

export class LibraryManager {
  constructor(audioEngine, onTrackSelect, onTrackMore) {
    this.audioEngine = audioEngine;
    this.onTrackSelect = onTrackSelect;
    this.onTrackMore = onTrackMore;
    
    this.tracks = [];
    this.currentSubtab = "songs";
    this.searchQuery = "";

    this.demoTracks = [
      { id: "demo1", title: "Aurora Borealis (FLAC 24/96)", artist: "TJ Sound Labs", album: "Audiophile Master Series", duration: 245, uri: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3" },
      { id: "demo2", title: "Biquad Harmonic Test (20Hz-20kHz)", artist: "DSP Engineering", album: "Acoustic Benchmarks", duration: 180, uri: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3" },
      { id: "demo3", title: "Spatial Multichannel 5.1 Suite", artist: "TJ Spatial Audio", album: "Surround Masterings", duration: 310, uri: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3" }
    ];
  }

  async loadLibrary() {
    if (this.audioEngine.isCapacitor && this.audioEngine.plugin) {
      try {
        const perm = await this.audioEngine.plugin.checkPermissions();
        if (perm.granted) {
          const res = await this.audioEngine.plugin.scanLibrary();
          if (res && res.tracks && res.tracks.length > 0) {
            this.tracks = res.tracks;
          } else {
            this.tracks = this.demoTracks;
          }
        } else {
          this.tracks = this.demoTracks;
        }
      } catch (err) {
        console.error("[LibraryManager] Native scan failed, using demo tracks:", err);
        this.tracks = this.demoTracks;
      }
    } else {
      this.tracks = this.demoTracks;
    }
    this.render();
  }

  setSubtab(subtab) {
    this.currentSubtab = subtab;
    this.render();
  }

  setSearchQuery(query) {
    this.searchQuery = query.toLowerCase();
    this.render();
  }

  getFilteredTracks() {
    let list = this.tracks;
    if (this.searchQuery) {
      list = list.filter(t => 
        (t.title && t.title.toLowerCase().includes(this.searchQuery)) ||
        (t.artist && t.artist.toLowerCase().includes(this.searchQuery)) ||
        (t.album && t.album.toLowerCase().includes(this.searchQuery))
      );
    }
    return list;
  }

  render() {
    const listContainer = document.getElementById("libraryTrackList");
    if (!listContainer) return;
    listContainer.innerHTML = "";

    const list = this.getFilteredTracks();
    if (list.length === 0) {
      listContainer.innerHTML = '<div style="padding: 24px; text-align: center; color: #64748b;">No tracks found in library.</div>';
      return;
    }

    list.forEach((track) => {
      const row = document.createElement("div");
      row.className = "track-row";
      if (this.audioEngine.currentTrack && this.audioEngine.currentTrack.id === track.id) {
        row.classList.add("playing");
      }

      const img = document.createElement("img");
      img.className = "track-row-art";
      UIComponents.renderTrackArtwork(track, img);

      const info = document.createElement("div");
      info.className = "track-row-info";

      const title = document.createElement("div");
      title.className = "track-row-title";
      title.innerText = track.title || "Unknown Title";

      const subtitle = document.createElement("div");
      subtitle.className = "track-row-subtitle";
      subtitle.innerText = `${track.artist || "Unknown Artist"} • ${track.album || "Unknown Album"}`;

      info.appendChild(title);
      info.appendChild(subtitle);

      const moreBtn = document.createElement("button");
      moreBtn.className = "track-row-more";
      moreBtn.innerHTML = "⋮";
      moreBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (this.onTrackMore) this.onTrackMore(track);
      });

      row.appendChild(img);
      row.appendChild(info);
      row.appendChild(moreBtn);

      row.addEventListener("click", () => {
        if (this.onTrackSelect) this.onTrackSelect(track, list);
      });

      listContainer.appendChild(row);
    });
  }
}
