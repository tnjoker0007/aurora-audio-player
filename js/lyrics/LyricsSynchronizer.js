/* ==========================================================================
   TJ LYRICS SYNCHRONIZER — LRC PARSER & ACTIVE LINE HIGHLIGHT
   ========================================================================== */

export class LyricsSynchronizer {
  constructor() {
    this.lyrics = [];
    this.activeLine = -1;
  }

  parseLRC(lrcText) {
    this.lyrics = [];
    if (!lrcText) return;

    const lines = lrcText.split("\n");
    const timeReg = /\[(\d{2}):(\d{2})\.(\d{2,3})\]/;

    lines.forEach((line) => {
      const match = timeReg.exec(line);
      if (match) {
        const min = parseInt(match[1]);
        const sec = parseInt(match[2]);
        const ms = parseInt(match[3]);
        const time = min * 60 + sec + ms / (match[3].length === 3 ? 1000 : 100);
        const text = line.replace(timeReg, "").trim();
        if (text) this.lyrics.push({ time, text });
      }
    });

    this.lyrics.sort((a, b) => a.time - b.time);
  }

  getLineForTime(seconds) {
    if (this.lyrics.length === 0) return -1;
    let index = -1;
    for (let i = 0; i < this.lyrics.length; i++) {
      if (seconds >= this.lyrics[i].time) {
        index = i;
      } else {
        break;
      }
    }
    return index;
  }
}
