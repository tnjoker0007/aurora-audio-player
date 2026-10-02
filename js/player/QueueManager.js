/* ==========================================================================
   TJ QUEUE MANAGER — UP NEXT QUEUE CONTROLLER
   ========================================================================== */

export class QueueManager {
  constructor() {
    this.queue = [];
    this.priorityQueue = []; // Explicit user queue (Play Next / Enqueue)
    this.currentIndex = -1;
    this.isShuffle = false;
    this.repeatMode = "off"; // "off", "song", "all"
  }

  setQueue(tracks, startIndex = 0) {
    this.queue = [...tracks];
    this.currentIndex = startIndex;
  }

  getCurrentTrack() {
    if (this.currentIndex >= 0 && this.currentIndex < this.queue.length) {
      return this.queue[this.currentIndex];
    }
    return null;
  }

  // Insert tracks immediately after currently playing track (Play Next)
  playNext(tracks) {
    const arr = Array.isArray(tracks) ? tracks : [tracks];
    this.priorityQueue.unshift(...arr);
    this.notifyQueueChanged();
  }

  // Append tracks to the end of user queue
  enqueue(tracks) {
    const arr = Array.isArray(tracks) ? tracks : [tracks];
    this.priorityQueue.push(...arr);
    this.notifyQueueChanged();
  }

  getPriorityQueue() {
    return this.priorityQueue;
  }

  removeFromPriorityQueue(index) {
    if (index >= 0 && index < this.priorityQueue.length) {
      this.priorityQueue.splice(index, 1);
      this.notifyQueueChanged();
    }
  }

  clearPriorityQueue() {
    this.priorityQueue = [];
    this.notifyQueueChanged();
  }

  notifyQueueChanged() {
    const el = document.getElementById("libQueueCount");
    if (el) {
      el.innerText = `${this.priorityQueue.length}/${this.priorityQueue.length}`;
    }
    if (window.tjQueueViewUpdate) {
      window.tjQueueViewUpdate();
    }
  }

  getNextTrack() {
    // 1. Repeat Current Song
    if (this.repeatMode === "song") {
      return this.getCurrentTrack();
    }

    // 2. Consume from priority queue if available
    if (this.priorityQueue.length > 0) {
      const nextTrack = this.priorityQueue.shift();
      this.notifyQueueChanged();
      // Keep track in playback queue
      if (this.currentIndex >= 0) {
        this.queue.splice(this.currentIndex + 1, 0, nextTrack);
        this.currentIndex++;
      } else {
        this.queue = [nextTrack];
        this.currentIndex = 0;
      }
      return nextTrack;
    }

    if (this.queue.length === 0) return null;

    // 3. Shuffle Mode
    if (this.isShuffle) {
      if (this.queue.length > 1) {
        let randIdx = Math.floor(Math.random() * this.queue.length);
        if (randIdx === this.currentIndex) {
          randIdx = (randIdx + 1) % this.queue.length;
        }
        this.currentIndex = randIdx;
      } else {
        this.currentIndex = 0;
      }
      return this.queue[this.currentIndex];
    }

    // 4. Sequential
    if (this.currentIndex + 1 < this.queue.length) {
      this.currentIndex++;
      return this.queue[this.currentIndex];
    } else if (this.repeatMode === "all") {
      this.currentIndex = 0;
      return this.queue[0];
    }
    return null;
  }

  getPrevTrack() {
    if (this.queue.length === 0) return null;
    if (this.currentIndex - 1 >= 0) {
      this.currentIndex--;
      return this.queue[this.currentIndex];
    }
    return this.queue[0];
  }

  clearQueue() {
    this.queue = [];
    this.priorityQueue = [];
    this.currentIndex = -1;
    this.notifyQueueChanged();
  }

  toggleShuffle() {
    this.isShuffle = !this.isShuffle;
    return this.isShuffle;
  }

  toggleRepeat() {
    if (this.repeatMode === "off") this.repeatMode = "all";
    else if (this.repeatMode === "all") this.repeatMode = "song";
    else this.repeatMode = "off";
    return this.repeatMode;
  }
}
