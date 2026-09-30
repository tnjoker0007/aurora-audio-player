/* ==========================================================================
   TJ QUEUE MANAGER — UP NEXT QUEUE CONTROLLER
   ========================================================================== */

export class QueueManager {
  constructor() {
    this.queue = [];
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

  getNextTrack() {
    if (this.queue.length === 0) return null;
    
    if (this.repeatMode === "song") {
      return this.getCurrentTrack();
    }

    if (this.isShuffle) {
      this.currentIndex = Math.floor(Math.random() * this.queue.length);
      return this.queue[this.currentIndex];
    }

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

  addToQueue(track) {
    this.queue.push(track);
  }

  clearQueue() {
    this.queue = [];
    this.currentIndex = -1;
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
