/* ==========================================================================
   TJ SEARCH CONTROLLER — LIVE DYNAMIC FILTERING, CHIPS & HISTORY
   Matches Screenshots 5 & 6 (Poweramp Search Layout)
   ========================================================================== */

import { UIComponents } from "../ui/UIComponents.js";

export class SearchController {
  constructor(libraryManager, audioEngine, queueManager, viewManager) {
    this.libraryManager = libraryManager;
    this.audioEngine = audioEngine;
    this.queueManager = queueManager;
    this.viewManager = viewManager;

    this.activeFilter = "all";
    this.searchQuery = "";
    this.history = this.loadHistory();

    this.initListeners();
    this.renderHistory();
  }

  loadHistory() {
    try {
      const stored = localStorage.getItem("tj_search_history");
      return stored ? JSON.parse(stored) : ["Anirudh", "Yuvan", "Arijit Singh", "Malayalam"];
    } catch (_) {
      return ["Anirudh", "Yuvan", "Arijit Singh"];
    }
  }

  saveHistory(query) {
    if (!query || query.length < 2) return;
    const clean = query.trim();
    this.history = [clean, ...this.history.filter((h) => h.toLowerCase() !== clean.toLowerCase())].slice(0, 10);
    try {
      localStorage.setItem("tj_search_history", JSON.stringify(this.history));
    } catch (_) {}
    this.renderHistory();
  }

  removeHistoryItem(query) {
    this.history = this.history.filter((h) => h.toLowerCase() !== query.toLowerCase());
    try {
      localStorage.setItem("tj_search_history", JSON.stringify(this.history));
    } catch (_) {}
    this.renderHistory();
  }

  clearAllHistory() {
    this.history = [];
    try {
      localStorage.removeItem("tj_search_history");
    } catch (_) {}
    this.renderHistory();
  }

  initListeners() {
    const input = document.getElementById("searchInput");
    const clearBtn = document.getElementById("btnSearchClear");
    const historyBox = document.getElementById("searchHistoryBox");
    const resultsList = document.getElementById("searchResultsList");

    if (input) {
      input.addEventListener("input", (e) => {
        this.searchQuery = e.target.value.trim().toLowerCase();
        if (this.searchQuery.length > 0) {
          if (historyBox) historyBox.style.display = "none";
          if (resultsList) resultsList.style.display = "flex";
          this.renderResults();
        } else {
          if (historyBox) historyBox.style.display = "flex";
          if (resultsList) resultsList.style.display = "none";
        }
      });

      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && this.searchQuery) {
          this.saveHistory(input.value.trim());
          input.blur();
        }
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        if (input) input.value = "";
        this.searchQuery = "";
        if (historyBox) historyBox.style.display = "flex";
        if (resultsList) resultsList.style.display = "none";
      });
    }

    // Category Filter Chips
    const chips = document.querySelectorAll(".search-chip");
    chips.forEach((chip) => {
      chip.addEventListener("click", () => {
        chips.forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        this.activeFilter = chip.dataset.filter || "all";
        this.renderResults();
      });
    });

    // Clear history
    const btnClearHistory = document.getElementById("btnClearHistory");
    if (btnClearHistory) {
      btnClearHistory.addEventListener("click", () => {
        this.clearAllHistory();
        UIComponents.showToast("Search history cleared");
      });
    }

    // Action buttons: Shuffle & Play All
    const btnSearchShuffle = document.getElementById("btnSearchShuffle");
    if (btnSearchShuffle) {
      btnSearchShuffle.addEventListener("click", () => {
        const results = this.getFilteredTracks();
        if (results.length > 0) {
          this.queueManager.setQueue(results, 0);
          this.queueManager.toggleShuffle();
          this.audioEngine.playTrack(results[0]);
          this.viewManager.switchView("player");
          UIComponents.showToast(`Shuffling ${results.length} search results`);
        }
      });
    }

    const btnSearchPlay = document.getElementById("btnSearchPlay");
    if (btnSearchPlay) {
      btnSearchPlay.addEventListener("click", () => {
        const results = this.getFilteredTracks();
        if (results.length > 0) {
          this.queueManager.setQueue(results, 0);
          this.audioEngine.playTrack(results[0]);
          this.viewManager.switchView("player");
          UIComponents.showToast(`Playing ${results.length} search results`);
        }
      });
    }
  }

  renderHistory() {
    const historyBox = document.getElementById("searchHistoryBox");
    if (!historyBox) return;

    if (this.history.length === 0) {
      historyBox.innerHTML = `<div style="color:#606375; font-size:0.85rem; padding:12px 0; text-align:center;">No recent searches</div>`;
      return;
    }

    historyBox.innerHTML = "";
    this.history.forEach((query) => {
      const item = document.createElement("div");
      item.className = "history-item";

      const text = document.createElement("span");
      text.className = "history-query";
      text.innerText = query;
      text.addEventListener("click", () => {
        const input = document.getElementById("searchInput");
        if (input) {
          input.value = query;
          this.searchQuery = query.toLowerCase();
          const resultsList = document.getElementById("searchResultsList");
          if (historyBox) historyBox.style.display = "none";
          if (resultsList) resultsList.style.display = "flex";
          this.renderResults();
        }
      });

      const delBtn = document.createElement("button");
      delBtn.className = "history-delete-btn";
      delBtn.innerText = "✕";
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.removeHistoryItem(query);
      });

      item.appendChild(text);
      item.appendChild(delBtn);
      historyBox.appendChild(item);
    });

    const clearLink = document.createElement("button");
    clearLink.className = "clear-history-link";
    clearLink.id = "btnClearHistory";
    clearLink.innerText = "Clear search history";
    clearLink.addEventListener("click", () => {
      this.clearAllHistory();
      UIComponents.showToast("Search history cleared");
    });
    historyBox.appendChild(clearLink);
  }

  getFilteredTracks() {
    const query = (this.searchQuery || "").trim().toLowerCase();
    const filter = this.activeFilter || "all";
    const all = this.libraryManager.tracks || [];

    if (!query && filter === "all") return all;

    return all.filter((t) => {
      const matchTitle = (t.title || "").toLowerCase().includes(query);
      const matchArtist = (t.artist || "").toLowerCase().includes(query);
      const matchAlbum = (t.album || "").toLowerCase().includes(query);
      const matchFolder = (t.folder || "").toLowerCase().includes(query);
      const matchGenre = (t.genre || "").toLowerCase().includes(query);

      if (filter === "albums") {
        return query ? (matchAlbum || matchTitle || matchArtist) : true;
      }
      if (filter === "artists" || filter === "album_artists") {
        return query ? (matchArtist || matchTitle) : true;
      }
      if (filter === "folders") {
        return query ? (matchFolder || matchTitle) : true;
      }
      if (filter === "genres") {
        return query ? (matchGenre || matchTitle) : true;
      }
      return matchTitle || matchArtist || matchAlbum || matchFolder || matchGenre;
    });
  }

  renderResults() {
    const listEl = document.getElementById("searchResultsList");
    if (!listEl) return;
    listEl.innerHTML = "";

    const results = this.getFilteredTracks();

    if (results.length === 0) {
      listEl.innerHTML = `<div style="text-align:center; padding:30px; color:#606375;">No results found for "${this.searchQuery}"</div>`;
      return;
    }

    const header = document.createElement("div");
    header.style.fontSize = "0.75rem";
    header.style.fontWeight = "700";
    header.style.color = "var(--accent-cyan)";
    header.style.textTransform = "uppercase";
    header.style.letterSpacing = "0.5px";
    header.style.padding = "4px 8px";
    header.innerText = `${results.length} Track${results.length > 1 ? "s" : ""} Found`;
    listEl.appendChild(header);

    results.forEach((track) => {
      const card = document.createElement("div");
      card.className = "track-item-card";

      const img = document.createElement("img");
      img.className = "track-thumb";
      UIComponents.renderTrackArtwork(track, img);

      const info = document.createElement("div");
      info.className = "track-info";

      const title = document.createElement("div");
      title.className = "track-name";
      title.innerText = track.title || "Unknown Title";

      const artist = document.createElement("div");
      artist.className = "track-artist";
      artist.innerText = `${track.artist || "Unknown Artist"} • ${track.album || "Unknown Album"}`;

      info.appendChild(title);
      info.appendChild(artist);

      const dur = document.createElement("div");
      dur.className = "track-duration";
      const m = Math.floor((track.duration || 0) / 60);
      const s = Math.floor((track.duration || 0) % 60);
      dur.innerText = `${m}:${s < 10 ? "0" : ""}${s}`;

      card.appendChild(img);
      card.appendChild(info);
      card.appendChild(dur);

      card.addEventListener("click", () => {
        this.saveHistory(this.searchQuery);
        this.queueManager.setQueue(results, results.indexOf(track));
        this.audioEngine.playTrack(track);
        this.viewManager.switchView("player");
      });

      listEl.appendChild(card);
    });
  }
}
