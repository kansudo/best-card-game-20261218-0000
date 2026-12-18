// Synthesised harbour sounds — no audio files. A low bell for the clash,
// paper-and-wood ticks for cards, a rising peal for victory.
let ctx = null;
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.12, slide = 0) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), c.currentTime + dur);
  g.gain.setValueAtTime(gain, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + dur);
}
export const sfx = {
  deal: () => tone(520, .07, 'triangle', .05, -220),
  play: () => { tone(300, .09, 'triangle', .09, -90); tone(880, .05, 'sine', .04); },
  flip: () => tone(700, .06, 'sine', .05, 300),
  clash: () => { tone(196, .35, 'sine', .16); tone(294, .28, 'sine', .08); },
  hurt: () => tone(140, .22, 'sawtooth', .07, -60),
  combo: () => [660, 880, 1100].forEach((f, i) => setTimeout(() => tone(f, .14, 'triangle', .09), i * 80)),
  win: () => [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .4, 'sine', .12), i * 140)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, .45, 'sine', .11), i * 190)),
  pick: () => tone(990, .08, 'triangle', .07),
};
