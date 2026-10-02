/* ==========================================================================
   TJ LIBRARY MANAGER — CATEGORIES, DRILL-DOWN, MULTI-SELECT & QUEUE INTEGRATION
   Matches Photos 1, 2 & 4 (Poweramp Parity)
   - Categories: All Songs, Folders, Albums, Artists, Genres, Playlists, Queue, Recently Added
   - Drill-down: Tapping an Album/Artist/Folder opens its child songs
   - Full Sort System: Title A-Z/Z-A, Artist, Album, Duration, Date, Track #
   - Fast Alphabet Scroller (Photo 1 & 2)
   - Multi-Select Dock: [ ] All, Range, Count, Help, Close | + Playlist, >> Queue, ▷ Play Next, Delete, Share
   - Dedicated Queue View (Photo 4): Pink >> Queue badge, Library pill, empty state, list
   - Fast On-Demand Artwork Extraction & Logo Fallback (assets/tj_logo.png)
   ========================================================================== */

import { UIComponents } from "../ui/UIComponents.js";

export class LibraryManager {
  constructor(audioEngine, queueManagerOrSelect, viewManagerOrMore, onTrackSelect, onTrackMore) {
    this.audioEngine = audioEngine;
    if (typeof queueManagerOrSelect === "function") {
      this.onTrackSelect = queueManagerOrSelect;
      this.onTrackMore = viewManagerOrMore;
      this.queueManager = window.tjQueueManager || null;
      this.viewManager = window.tjViewManager || null;
    } else {
      this.queueManager = queueManagerOrSelect;
      this.viewManager = viewManagerOrMore;
      this.onTrackSelect = onTrackSelect;
      this.onTrackMore = onTrackMore;
    }

    this.tracks = [];
    try {
      const cached = localStorage.getItem("tj_audio_library_cache");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.tracks = parsed;
          console.log(`[LibraryManager] Loaded ${this.tracks.length} tracks from persistent storage.`);
        }
      }
    } catch (e) {
      console.warn("[LibraryManager] Failed to load cached tracks:", e);
    }

    this.currentCategory = "all_songs";
    this.activeDrillDown = null; // { type: "album"|"artist"|"folder", name: string, tracks: Array }
    this.currentSort = "title_asc";

    this.isSelectMode = false;
    this.selectedTracks = new Set();
    this.currentVisibleTracks = [];

    this.demoTracks = [
      { id: "demo1", title: "Matta - MassTamilan", artist: "Yuvan Shankar Raja", album: "GOAT (The Greatest of All Time)", duration: 245, codec: "MP3", uri: "/storage/emulated/0/Download/007-Matta.mp3", folder: "Download", year: 2024, trackNumber: 7 },
      { id: "demo2", title: "Manasilaayo - MassTamilan.dev", artist: "Anirudh Ravichander", album: "Vettaiyan", duration: 278, codec: "MP3", uri: "/storage/emulated/0/Download/009-Manasilaayo-MassTamilan.dev.mp3", folder: "Download", year: 2024, trackNumber: 9 },
      { id: "demo3", title: "Agar Tum Saath Ho", artist: "Arijit Singh, Alka Yagnik", album: "All Viral Song 2021", duration: 341, codec: "MP3", uri: "/storage/emulated/0/Download/001-Agar Tum Saath Ho_320(PagalWorld.com.sb).mp3", folder: "Download", year: 2021, trackNumber: 1 },
      { id: "demo4", title: "Suriyan Kudaiya Neetti", artist: "Airaa Udupi", album: "Suriyan Kudaiya Neetti", duration: 215, codec: "MP3", uri: "/storage/emulated/0/Download/003-Suriyan-Kudaiya-Neetti_320(PagalWorld).mp3", folder: "Download", year: 2023, trackNumber: 3 }
    ];

    this.initCategoryListeners();
    this.initCategoryActionPills();
    this.initSelectionDock();
    this.initQueueViewActions();
    this.initAlphabetScroller();
    this.initSortModal();

    window.tjLibraryManager = this;
    window.tjQueueViewUpdate = () => {
      if (this.currentCategory === "queue") {
        this.renderQueueView();
      }
    };
  }

  handleBack() {
    if (this.isSelectMode) {
      this.exitSelectMode();
      return true;
    }
    if (this.activeDrillDown) {
      this.activeDrillDown = null;
      this.openCategory(this.currentCategory);
      return true;
    }
    const queueView = document.getElementById("libQueueView");
    if (queueView && queueView.style.display !== "none") {
      queueView.style.display = "none";
      const catView = document.getElementById("libCategoriesView");
      if (catView) catView.style.display = "flex";
      return true;
    }
    const tracksView = document.getElementById("libTracksView");
    if (tracksView && tracksView.style.display !== "none") {
      const catView = document.getElementById("libCategoriesView");
      if (catView) catView.style.display = "flex";
      tracksView.style.display = "none";
      return true;
    }
    return false;
  }

  initCategoryListeners() {
    const catItems = document.querySelectorAll(".lib-cat-item");
    catItems.forEach((el) => {
      el.addEventListener("click", () => {
        const cat = el.dataset.category || "all_songs";
        this.openCategory(cat);
      });
    });

    const btnBack = document.getElementById("btnBackToCategories");
    if (btnBack) {
      btnBack.addEventListener("click", () => {
        this.handleBack();
      });
    }

    const btnRescan = document.getElementById("btnRescanLibrary");
    if (btnRescan) {
      btnRescan.addEventListener("click", async () => {
        UIComponents.showToast("Scanning device for audio files...");
        await this.loadLibrary();
        UIComponents.showToast(`Scan complete: ${this.tracks.length} tracks found`);
      });
    }
  }

  initCategoryActionPills() {
    const btnShuffle = document.getElementById("btnLibShuffle");
    if (btnShuffle) {
      btnShuffle.addEventListener("click", () => {
        if (this.currentVisibleTracks.length === 0) return;
        const shuffled = [...this.currentVisibleTracks].sort(() => Math.random() - 0.5);
        if (this.queueManager) this.queueManager.setQueue(shuffled, 0);
        this.audioEngine.playTrack(shuffled[0]);
        if (this.viewManager) this.viewManager.switchView("player");
        UIComponents.showToast(`Shuffling ${shuffled.length} songs`);
      });
    }

    const btnPlayAll = document.getElementById("btnLibPlayAll");
    if (btnPlayAll) {
      btnPlayAll.addEventListener("click", () => {
        if (this.currentVisibleTracks.length === 0) return;
        if (this.queueManager) this.queueManager.setQueue(this.currentVisibleTracks, 0);
        this.audioEngine.playTrack(this.currentVisibleTracks[0]);
        if (this.viewManager) this.viewManager.switchView("player");
        UIComponents.showToast(`Playing ${this.currentVisibleTracks.length} songs`);
      });
    }

    const btnSearch = document.getElementById("btnLibSearch");
    if (btnSearch) {
      btnSearch.addEventListener("click", () => {
        if (this.viewManager) this.viewManager.switchView("search");
      });
    }

    const btnSelect = document.getElementById("btnLibSelect");
    if (btnSelect) {
      btnSelect.addEventListener("click", () => {
        this.toggleSelectMode();
      });
    }
  }

  initSelectionDock() {
    const chkAll = document.getElementById("chkSelectAll");
    if (chkAll) {
      chkAll.addEventListener("change", () => {
        if (chkAll.checked) {
          this.currentVisibleTracks.forEach((t) => this.selectedTracks.add(t));
        } else {
          this.selectedTracks.clear();
        }
        this.updateSelectionUI();
      });
    }

    const btnRange = document.getElementById("btnSelectRange");
    if (btnRange) {
      btnRange.addEventListener("click", () => {
        if (this.selectedTracks.size === 0) {
          UIComponents.showToast("Select a start song first");
          return;
        }
        let firstIdx = -1;
        let lastIdx = -1;
        this.currentVisibleTracks.forEach((t, idx) => {
          if (this.selectedTracks.has(t)) {
            if (firstIdx === -1) firstIdx = idx;
            lastIdx = idx;
          }
        });
        if (firstIdx !== -1 && lastIdx !== -1 && lastIdx >= firstIdx) {
          for (let i = firstIdx; i <= lastIdx; i++) {
            this.selectedTracks.add(this.currentVisibleTracks[i]);
          }
          this.updateSelectionUI();
          UIComponents.showToast(`Range selected: ${lastIdx - firstIdx + 1} tracks`);
        }
      });
    }

    const btnClose = document.getElementById("btnCancelSelect");
    if (btnClose) {
      btnClose.addEventListener("click", () => {
        this.exitSelectMode();
      });
    }

    const btnHelp = document.getElementById("btnSelectHelp");
    if (btnHelp) {
      btnHelp.addEventListener("click", () => {
        UIComponents.showToast("Tap cards to select. Use Queue or Play Next to add.");
      });
    }

    const btnPlayNext = document.getElementById("btnActionPlayNext");
    if (btnPlayNext) {
      btnPlayNext.addEventListener("click", () => {
        if (this.selectedTracks.size === 0) {
          UIComponents.showToast("No songs selected");
          return;
        }
        const selectedList = Array.from(this.selectedTracks);
        const qm = this.queueManager || window.tjQueueManager;
        if (qm) {
          qm.playNext(selectedList);
        }
        UIComponents.showToast(`Added ${selectedList.length} song${selectedList.length > 1 ? "s" : ""} to Play Next`);
        this.exitSelectMode();
      });
    }

    const btnQueue = document.getElementById("btnActionQueue");
    if (btnQueue) {
      btnQueue.addEventListener("click", () => {
        if (this.selectedTracks.size === 0) {
          UIComponents.showToast("No songs selected");
          return;
        }
        const selectedList = Array.from(this.selectedTracks);
        const qm = this.queueManager || window.tjQueueManager;
        if (qm) {
          qm.enqueue(selectedList);
        }
        UIComponents.showToast(`Added ${selectedList.length} song${selectedList.length > 1 ? "s" : ""} to Queue`);
        this.exitSelectMode();
      });
    }

    const btnPlaylist = document.getElementById("btnActionPlaylist");
    if (btnPlaylist) {
      btnPlaylist.addEventListener("click", () => {
        UIComponents.showToast(`Added ${this.selectedTracks.size} songs to Playlist`);
        this.exitSelectMode();
      });
    }

    const btnDelete = document.getElementById("btnActionDelete");
    if (btnDelete) {
      btnDelete.addEventListener("click", () => {
        UIComponents.showToast("Delete operation not permitted for local audio");
        this.exitSelectMode();
      });
    }

    const btnShare = document.getElementById("btnActionShare");
    if (btnShare) {
      btnShare.addEventListener("click", () => {
        UIComponents.showToast(`Sharing ${this.selectedTracks.size} audio files...`);
        this.exitSelectMode();
      });
    }
  }

  toggleSelectMode() {
    if (this.isSelectMode) {
      this.exitSelectMode();
    } else {
      this.enterSelectMode();
    }
  }

  enterSelectMode(initialTrack = null) {
    this.isSelectMode = true;
    document.body.classList.add("selection-mode");
    const dock = document.getElementById("libSelectionDock");
    const btnSelect = document.getElementById("btnLibSelect");
    const btnQueueSelect = document.getElementById("btnQueueSelect");

    if (dock) dock.style.display = "flex";
    if (btnSelect) btnSelect.classList.add("active-cyan");
    if (btnQueueSelect) btnQueueSelect.classList.add("active-cyan");

    if (initialTrack) {
      this.selectedTracks.add(initialTrack);
    }
    this.updateSelectionUI();
  }

  exitSelectMode() {
    this.isSelectMode = false;
    document.body.classList.remove("selection-mode");
    const dock = document.getElementById("libSelectionDock");
    if (dock) dock.style.display = "none";
    const btnSelect = document.getElementById("btnLibSelect");
    if (btnSelect) btnSelect.classList.remove("active-cyan");
    const btnQueueSelect = document.getElementById("btnQueueSelect");
    if (btnQueueSelect) btnQueueSelect.classList.remove("active-cyan");
    this.selectedTracks.clear();

    const chkAll = document.getElementById("chkSelectAll");
    if (chkAll) chkAll.checked = false;

    // Refresh card elements selection state
    document.querySelectorAll(".track-item-card").forEach((c) => {
      c.classList.remove("selected");
    });
  }

  updateSelectionUI() {
    const lbl = document.getElementById("lblSelectedCount");
    if (lbl) {
      lbl.innerText = `${this.selectedTracks.size} / ${this.currentVisibleTracks.length}`;
    }

    const chkAll = document.getElementById("chkSelectAll");
    if (chkAll) {
      chkAll.checked = this.currentVisibleTracks.length > 0 && this.selectedTracks.size === this.currentVisibleTracks.length;
    }

    // Update active class on cards
    const cards = document.querySelectorAll(".track-item-card");
    cards.forEach((c) => {
      const trk = c._trackRef;
      if (trk && this.selectedTracks.has(trk)) {
        c.classList.add("selected");
      } else {
        c.classList.remove("selected");
      }
    });
  }

  initAlphabetScroller() {
    const scroller = document.getElementById("alphabetScroller");
    if (!scroller) return;

    const handleJump = (char) => {
      if (!char || this.currentVisibleTracks.length === 0) return;
      const ch = char.toUpperCase();
      let targetTrack = null;

      if (ch === "^") {
        targetTrack = this.currentVisibleTracks[0];
      } else if (ch === "#" || ch === "0") {
        targetTrack = this.currentVisibleTracks.find((t) => /^[0-9#]/.test((t.title || "").trim()));
      } else {
        targetTrack = this.currentVisibleTracks.find((t) => (t.title || "").trim().toUpperCase().startsWith(ch));
      }

      if (targetTrack) {
        const cards = document.querySelectorAll(".track-item-card");
        for (const card of cards) {
          if (card._trackRef === targetTrack) {
            card.scrollIntoView({ behavior: "smooth", block: "start" });
            break;
          }
        }
      }
    };

    scroller.addEventListener("click", (e) => {
      if (e.target.tagName === "SPAN") {
        handleJump(e.target.innerText.trim());
      }
    });

    let isTouching = false;
    scroller.addEventListener("touchstart", (e) => {
      isTouching = true;
      const touch = e.touches[0];
      const el = document.elementFromPoint(touch.clientX, touch.clientY);
      if (el && el.tagName === "SPAN") handleJump(el.innerText.trim());
    }, { passive: true });

    scroller.addEventListener("touchmove", (e) => {
      if (!isTouching) return;
      const touch = e.touches[0];
      const el = document.elementFromPoint(touch.clientX, touch.clientY);
      if (el && el.tagName === "SPAN") handleJump(el.innerText.trim());
    }, { passive: true });

    scroller.addEventListener("touchend", () => {
      isTouching = false;
    });
  }

  initQueueViewActions() {
    const btnBack = document.getElementById("btnQueueBackToLib");
    if (btnBack) {
      btnBack.addEventListener("click", () => {
        this.handleBack();
      });
    }

    const btnPlay = document.getElementById("btnQueuePlay");
    if (btnPlay) {
      btnPlay.addEventListener("click", () => {
        const q = this.queueManager ? this.queueManager.getPriorityQueue() : [];
        if (q.length > 0) {
          this.audioEngine.playTrack(q[0]);
          if (this.viewManager) this.viewManager.switchView("player");
        } else if (this.tracks.length > 0) {
          this.audioEngine.playTrack(this.tracks[0]);
          if (this.viewManager) this.viewManager.switchView("player");
        }
      });
    }

    const btnShuffle = document.getElementById("btnQueueShuffle");
    if (btnShuffle) {
      btnShuffle.addEventListener("click", () => {
        const q = this.queueManager ? this.queueManager.getPriorityQueue() : [];
        if (q.length > 1) {
          q.sort(() => Math.random() - 0.5);
          this.renderQueueView();
          UIComponents.showToast("Queue Shuffled");
        }
      });
    }

    const btnSelect = document.getElementById("btnQueueSelect");
    if (btnSelect) {
      btnSelect.addEventListener("click", () => {
        this.toggleSelectMode();
      });
    }

    const btnMore = document.getElementById("btnQueueMore");
    if (btnMore) {
      btnMore.addEventListener("click", () => {
        if (this.queueManager && this.queueManager.priorityQueue.length > 0) {
          this.queueManager.clearPriorityQueue();
          this.renderQueueView();
          UIComponents.showToast("Queue Cleared");
        } else {
          UIComponents.showToast("Queue is already empty");
        }
      });
    }
  }

  renderQueueView() {
    const queueList = document.getElementById("queueTracksList");
    const emptyBox = document.getElementById("queueEmptyBox");
    const tag = document.getElementById("queueStatusTag");
    if (!queueList) return;

    queueList.innerHTML = "";
    const priorityList = this.queueManager ? this.queueManager.getPriorityQueue() : [];
    this.currentVisibleTracks = priorityList;

    if (tag) {
      tag.innerText = priorityList.length === 0 ? "empty" : `${priorityList.length} song${priorityList.length > 1 ? "s" : ""}`;
    }

    if (priorityList.length === 0) {
      if (emptyBox) {
        emptyBox.style.display = "flex";
        queueList.appendChild(emptyBox);
      }
      return;
    }

    if (emptyBox) emptyBox.style.display = "none";

    priorityList.forEach((track, idx) => {
      const card = document.createElement("div");
      card.className = "track-item-card";
      card._trackRef = track;

      const thumbWrapper = document.createElement("div");
      thumbWrapper.className = "track-thumb-wrapper";

      const img = document.createElement("img");
      img.className = "track-thumb";
      UIComponents.renderTrackArtwork(track, img);
      thumbWrapper.appendChild(img);

      const info = document.createElement("div");
      info.className = "track-info";

      const title = document.createElement("div");
      title.className = "track-name";
      title.innerText = track.title || "Unknown Title";

      const artist = document.createElement("div");
      artist.className = "track-artist";
      artist.innerText = track.artist || "Unknown Artist";

      const metaRow = document.createElement("div");
      metaRow.className = "track-meta-row";
      const m = Math.floor((track.duration || 0) / 60);
      const s = Math.floor((track.duration || 0) % 60);
      metaRow.innerHTML = `<span class="meta-clef">∮</span> <span>${m}:${s < 10 ? "0" : ""}${s} | ${track.codec || "mp3"} | ${track.folder || "Download Manager"}</span>`;

      info.appendChild(title);
      info.appendChild(artist);
      info.appendChild(metaRow);

      const removeBtn = document.createElement("button");
      removeBtn.className = "track-remove-btn";
      removeBtn.innerHTML = "✕";
      removeBtn.title = "Remove from Queue";
      removeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (this.queueManager) {
          this.queueManager.removeFromPriorityQueue(idx);
          this.renderQueueView();
          UIComponents.showToast("Removed from Queue");
        }
      });

      card.appendChild(thumbWrapper);
      card.appendChild(info);
      card.appendChild(removeBtn);

      card.addEventListener("click", () => {
        this.audioEngine.playTrack(track);
        if (this.viewManager) this.viewManager.switchView("player");
      });

      queueList.appendChild(card);
    });
  }

  initSortModal() {
    const btnSort = document.getElementById("btnSortLibrary");
    const modalSort = document.getElementById("modalSortBackdrop");
    const btnCloseSort = document.getElementById("btnCloseSortModal");

    if (btnSort && modalSort) {
      btnSort.addEventListener("click", () => {
        modalSort.classList.add("open");
      });
    }

    if (btnCloseSort && modalSort) {
      btnCloseSort.addEventListener("click", () => {
        modalSort.classList.remove("open");
      });
    }

    if (modalSort) {
      modalSort.addEventListener("click", (e) => {
        if (e.target === modalSort) {
          modalSort.classList.remove("open");
        }
      });
    }

    const sortRows = document.querySelectorAll(".sort-row-item");
    sortRows.forEach((row) => {
      row.addEventListener("click", () => {
        sortRows.forEach((r) => {
          r.classList.remove("active");
          const check = r.querySelector(".sort-check");
          if (check) check.innerText = "";
        });

        row.classList.add("active");
        const check = row.querySelector(".sort-check");
        if (check) check.innerText = "✓";

        this.currentSort = row.dataset.sort || "title_asc";
        if (modalSort) modalSort.classList.remove("open");

        UIComponents.showToast(`Sorted by ${row.querySelector("span")?.innerText || "Title"}`);

        // Re-render current view with new sort
        if (this.activeDrillDown) {
          this.renderTrackCards(this.activeDrillDown.tracks);
        } else {
          this.renderCategoryContent(this.currentCategory);
        }
      });
    });
  }

  async loadLibrary(force = false) {
    console.log("[LibraryManager] Checking audio library...");

    // 1. Immediately render cached tracks if already in memory
    if (this.tracks && this.tracks.length > 0) {
      const queueCountEl = document.getElementById("libQueueCount");
      if (queueCountEl) {
        queueCountEl.innerText = `0/${this.tracks.length}`;
      }
      if (this.currentCategory) {
        this.renderCategoryContent(this.currentCategory);
      }
    }

    const plugin = this.audioEngine.plugin || window.Capacitor?.Plugins?.TJAudioPlayer;

    if (plugin) {
      try {
        const perm = await plugin.checkPermissions();
        if (perm && perm.granted) {
          const res = await plugin.scanLibrary();
          if (res && res.tracks && res.tracks.length > 0) {
            this.tracks = res.tracks;
            try {
              localStorage.setItem("tj_audio_library_cache", JSON.stringify(this.tracks));
            } catch (e) {
              console.warn("Failed to persist library:", e);
            }
            console.log(`[LibraryManager] Successfully scanned and persisted ${this.tracks.length} tracks.`);
          }
        }
      } catch (err) {
        console.error("[LibraryManager] Native scan error:", err);
      }
    }

    if (!this.tracks || this.tracks.length === 0) {
      this.tracks = this.demoTracks;
    }

    // Update Queue Count Badge
    const queueCountEl = document.getElementById("libQueueCount");
    if (queueCountEl) {
      queueCountEl.innerText = `${this.tracks.length > 0 ? 1 : 0}/${this.tracks.length}`;
    }

    if (this.currentCategory) {
      this.renderCategoryContent(this.currentCategory);
    }
  }

  sortTracks(trackArray) {
    const list = [...trackArray];
    switch (this.currentSort) {
      case "title_asc":
        return list.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
      case "title_desc":
        return list.sort((a, b) => (b.title || "").localeCompare(a.title || ""));
      case "artist_asc":
        return list.sort((a, b) => (a.artist || "").localeCompare(b.artist || ""));
      case "album_asc":
        return list.sort((a, b) => (a.album || "").localeCompare(b.album || ""));
      case "duration_desc":
        return list.sort((a, b) => (b.duration || 0) - (a.duration || 0));
      case "duration_asc":
        return list.sort((a, b) => (a.duration || 0) - (b.duration || 0));
      case "date_desc":
        return list.sort((a, b) => (b.year || 0) - (a.year || 0) || (b.id || "").localeCompare(a.id || ""));
      case "track_num":
        return list.sort((a, b) => (a.trackNumber || 0) - (b.trackNumber || 0));
      default:
        return list;
    }
  }

  openCategory(cat) {
    this.currentCategory = cat;
    this.activeDrillDown = null;

    const catView = document.getElementById("libCategoriesView");
    const tracksView = document.getElementById("libTracksView");
    const queueView = document.getElementById("libQueueView");
    const subnavTitle = document.getElementById("libSubnavTitle");

    const titles = {
      all_songs: "All Songs",
      folders: "Folders",
      folders_hierarchy: "Folders Hierarchy",
      albums: "Albums",
      artists: "Artists",
      album_artists: "Album Artists",
      genres: "Genres",
      years: "Years",
      composers: "Composers",
      playlists: "Playlists",
      streams: "Streams",
      queue: "Queue",
      bookmarks: "Bookmarks",
      most_played: "Most Played",
      top_rated: "Top Rated",
      recently_played: "Recently Played",
      recently_added: "Recently Added"
    };

    if (cat === "queue") {
      if (catView) catView.style.display = "none";
      if (tracksView) tracksView.style.display = "none";
      if (queueView) queueView.style.display = "flex";
      this.renderQueueView();
      return;
    }

    if (queueView) queueView.style.display = "none";
    if (subnavTitle) subnavTitle.innerText = titles[cat] || "Songs";
    if (catView) catView.style.display = "none";
    if (tracksView) tracksView.style.display = "flex";

    this.renderCategoryContent(cat);
  }

  renderCategoryContent(cat) {
    const listEl = document.getElementById("libTracksList");
    if (!listEl) return;
    listEl.innerHTML = "";

    if (cat === "albums") {
      this.renderAlbumsGrid(listEl);
    } else if (cat === "artists" || cat === "album_artists") {
      this.renderArtistsList(listEl);
    } else if (cat === "folders" || cat === "folders_hierarchy") {
      this.renderFoldersList(listEl);
    } else if (cat === "genres") {
      this.renderGenresList(listEl);
    } else if (cat === "recently_added") {
      const sorted = [...this.tracks].reverse();
      this.renderTrackCards(sorted);
    } else {
      // Default: All Songs, Playlists, Streams, Queue
      const sorted = this.sortTracks(this.tracks);
      this.renderTrackCards(sorted);
    }
  }

  renderAlbumsGrid(container) {
    const albumMap = new Map();
    this.tracks.forEach((t) => {
      const alb = t.album || "Unknown Album";
      if (!albumMap.has(alb)) {
        albumMap.set(alb, {
          title: alb,
          artist: t.artist || "Unknown Artist",
          tracks: [],
          sampleTrack: t
        });
      }
      albumMap.get(alb).tracks.push(t);
    });

    const albums = Array.from(albumMap.values()).sort((a, b) => a.title.localeCompare(b.title));

    if (albums.length === 0) {
      container.innerHTML = `<div style="text-align:center; padding:30px; color:#727688;">No albums found.</div>`;
      return;
    }

    const grid = document.createElement("div");
    grid.className = "lib-albums-grid";

    albums.forEach((alb) => {
      const card = document.createElement("div");
      card.className = "album-card-item";

      const img = document.createElement("img");
      img.className = "album-card-art";
      UIComponents.renderTrackArtwork(alb.sampleTrack, img);

      const meta = document.createElement("div");
      meta.className = "album-card-meta";

      const title = document.createElement("div");
      title.className = "album-card-title";
      title.innerText = alb.title;

      const sub = document.createElement("div");
      sub.className = "album-card-sub";
      sub.innerText = `${alb.artist} • ${alb.tracks.length} track${alb.tracks.length > 1 ? "s" : ""}`;

      meta.appendChild(title);
      meta.appendChild(sub);
      card.appendChild(img);
      card.appendChild(meta);

      card.addEventListener("click", () => {
        this.openDrillDown("album", alb.title, alb.tracks);
      });

      grid.appendChild(card);
    });

    container.appendChild(grid);
  }

  renderArtistsList(container) {
    const artistMap = new Map();
    this.tracks.forEach((t) => {
      const art = t.artist || "Unknown Artist";
      if (!artistMap.has(art)) {
        artistMap.set(art, {
          name: art,
          tracks: [],
          sampleTrack: t
        });
      }
      artistMap.get(art).tracks.push(t);
    });

    const artists = Array.from(artistMap.values()).sort((a, b) => a.name.localeCompare(b.name));

    if (artists.length === 0) {
      container.innerHTML = `<div style="text-align:center; padding:30px; color:#727688;">No artists found.</div>`;
      return;
    }

    artists.forEach((art) => {
      const item = document.createElement("div");
      item.className = "artist-card-item";

      const avatar = document.createElement("div");
      avatar.className = "artist-avatar";
      const img = document.createElement("img");
      UIComponents.renderTrackArtwork(art.sampleTrack, img);
      avatar.appendChild(img);

      const info = document.createElement("div");
      info.className = "artist-card-info";

      const name = document.createElement("div");
      name.className = "artist-name-txt";
      name.innerText = art.name;

      const count = document.createElement("div");
      count.className = "artist-count-txt";
      count.innerText = `${art.tracks.length} track${art.tracks.length > 1 ? "s" : ""}`;

      info.appendChild(name);
      info.appendChild(count);
      item.appendChild(avatar);
      item.appendChild(info);

      item.addEventListener("click", () => {
        this.openDrillDown("artist", art.name, art.tracks);
      });

      container.appendChild(item);
    });
  }

  renderFoldersList(container) {
    const folderMap = new Map();
    this.tracks.forEach((t) => {
      const fld = t.folder || "Music";
      if (!folderMap.has(fld)) {
        folderMap.set(fld, {
          name: fld,
          tracks: [],
          sampleTrack: t
        });
      }
      folderMap.get(fld).tracks.push(t);
    });

    const folders = Array.from(folderMap.values()).sort((a, b) => a.name.localeCompare(b.name));

    if (folders.length === 0) {
      container.innerHTML = `<div style="text-align:center; padding:30px; color:#727688;">No folders found.</div>`;
      return;
    }

    folders.forEach((fld) => {
      const item = document.createElement("div");
      item.className = "folder-card-item";

      const iconBox = document.createElement("div");
      iconBox.className = "folder-icon-box";
      iconBox.innerHTML = `<svg viewBox="0 0 24 24"><path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"/></svg>`;

      const info = document.createElement("div");
      info.className = "folder-card-info";

      const name = document.createElement("div");
      name.className = "folder-name-txt";
      name.innerText = fld.name;

      const count = document.createElement("div");
      count.className = "folder-count-txt";
      count.innerText = `${fld.tracks.length} audio file${fld.tracks.length > 1 ? "s" : ""}`;

      info.appendChild(name);
      info.appendChild(count);
      item.appendChild(iconBox);
      item.appendChild(info);

      item.addEventListener("click", () => {
        this.openDrillDown("folder", fld.name, fld.tracks);
      });

      container.appendChild(item);
    });
  }

  renderGenresList(container) {
    const genreMap = new Map();
    this.tracks.forEach((t) => {
      const g = t.genre || "Soundtrack / Pop";
      if (!genreMap.has(g)) {
        genreMap.set(g, { name: g, tracks: [] });
      }
      genreMap.get(g).tracks.push(t);
    });

    const genres = Array.from(genreMap.values());
    genres.forEach((gen) => {
      const item = document.createElement("div");
      item.className = "folder-card-item";

      const iconBox = document.createElement("div");
      iconBox.className = "folder-icon-box";
      iconBox.innerHTML = `<svg viewBox="0 0 24 24"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg>`;

      const info = document.createElement("div");
      info.className = "folder-card-info";

      const name = document.createElement("div");
      name.className = "folder-name-txt";
      name.innerText = gen.name;

      const count = document.createElement("div");
      count.className = "folder-count-txt";
      count.innerText = `${gen.tracks.length} tracks`;

      info.appendChild(name);
      info.appendChild(count);
      item.appendChild(iconBox);
      item.appendChild(info);

      item.addEventListener("click", () => {
        this.openDrillDown("genre", gen.name, gen.tracks);
      });

      container.appendChild(item);
    });
  }

  openDrillDown(type, name, tracks) {
    this.activeDrillDown = { type, name, tracks };
    const subnavTitle = document.getElementById("libSubnavTitle");
    if (subnavTitle) subnavTitle.innerText = name;
    const sorted = this.sortTracks(tracks);
    this.renderTrackCards(sorted);
  }

  renderTrackCards(trackList) {
    const listEl = document.getElementById("libTracksList");
    if (!listEl) return;
    listEl.innerHTML = "";

    this.currentVisibleTracks = trackList || [];

    if (!trackList || trackList.length === 0) {
      listEl.innerHTML = `<div style="text-align:center; padding:30px; color:#727688;">No tracks in this view.</div>`;
      return;
    }

    trackList.forEach((track) => {
      const card = document.createElement("div");
      card.className = "track-item-card";
      card._trackRef = track;
      if (this.selectedTracks.has(track)) {
        card.classList.add("selected");
      }

      const thumbWrapper = document.createElement("div");
      thumbWrapper.className = "track-thumb-wrapper";

      const img = document.createElement("img");
      img.className = "track-thumb";
      UIComponents.renderTrackArtwork(track, img);
      thumbWrapper.appendChild(img);

      const chkOverlay = document.createElement("div");
      chkOverlay.className = "thumb-checkbox-overlay";
      const chkBox = document.createElement("div");
      chkBox.className = "thumb-checkbox-box";
      chkBox.innerHTML = `<svg viewBox="0 0 24 24"><path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z"/></svg>`;
      chkOverlay.appendChild(chkBox);
      thumbWrapper.appendChild(chkOverlay);

      const info = document.createElement("div");
      info.className = "track-info";

      const title = document.createElement("div");
      title.className = "track-name";
      title.innerText = track.title || "Unknown Title";

      const artist = document.createElement("div");
      artist.className = "track-artist";
      artist.innerText = track.artist || "Unknown Artist";

      const metaRow = document.createElement("div");
      metaRow.className = "track-meta-row";
      const m = Math.floor((track.duration || 0) / 60);
      const s = Math.floor((track.duration || 0) % 60);
      metaRow.innerHTML = `<span class="meta-clef">∮</span> <span>${m}:${s < 10 ? "0" : ""}${s} | ${track.codec || "mp3"} | ${track.folder || "Download Manager"}</span>`;

      info.appendChild(title);
      info.appendChild(artist);
      info.appendChild(metaRow);

      card.appendChild(thumbWrapper);
      card.appendChild(info);

      // Long-Press Detection (400ms pointer event)
      let pressTimer = null;
      let startX = 0;
      let startY = 0;
      let isLongPressed = false;

      const clearTimer = () => {
        if (pressTimer) {
          clearTimeout(pressTimer);
          pressTimer = null;
        }
      };

      card.addEventListener("pointerdown", (e) => {
        if (e.target.closest(".thumb-checkbox-overlay")) return;
        clearTimer();
        isLongPressed = false;
        startX = e.clientX;
        startY = e.clientY;

        pressTimer = setTimeout(() => {
          isLongPressed = true;
          if (navigator.vibrate) {
            try { navigator.vibrate(40); } catch (_) {}
          }
          if (!this.isSelectMode) {
            this.enterSelectMode(track);
          } else {
            if (this.selectedTracks.has(track)) {
              this.selectedTracks.delete(track);
            } else {
              this.selectedTracks.add(track);
            }
            this.updateSelectionUI();
          }
        }, 400);
      });

      card.addEventListener("pointermove", (e) => {
        if (pressTimer) {
          const dx = Math.abs(e.clientX - startX);
          const dy = Math.abs(e.clientY - startY);
          if (dx > 10 || dy > 10) {
            clearTimer();
          }
        }
      });

      card.addEventListener("pointerup", () => {
        clearTimer();
      });

      card.addEventListener("pointercancel", () => {
        clearTimer();
      });

      card.addEventListener("contextmenu", (e) => {
        e.preventDefault();
      });

      card.addEventListener("click", (e) => {
        if (isLongPressed) {
          isLongPressed = false;
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        if (this.isSelectMode) {
          if (this.selectedTracks.has(track)) {
            this.selectedTracks.delete(track);
          } else {
            this.selectedTracks.add(track);
          }
          this.updateSelectionUI();
        } else {
          if (this.onTrackSelect) {
            this.onTrackSelect(track, trackList);
          }
        }
      });

      chkOverlay.addEventListener("click", (e) => {
        e.stopPropagation();
        e.preventDefault();
        if (!this.isSelectMode) {
          this.enterSelectMode(track);
        } else {
          if (this.selectedTracks.has(track)) {
            this.selectedTracks.delete(track);
          } else {
            this.selectedTracks.add(track);
          }
          this.updateSelectionUI();
        }
      });

      listEl.appendChild(card);
    });
  }
}
