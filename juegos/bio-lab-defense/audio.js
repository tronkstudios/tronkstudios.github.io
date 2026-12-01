const KEY = "biolab_sound";
let enabled = false;
let context;
try {
  enabled = localStorage.getItem(KEY) === "on";
} catch {
  /* optional */
}

const tones = {
  build: [180, 370, 610],
  wave: [180, 230, 385],
  ready: [440, 660, 880],
  alert: [275, 350, 275],
  objective: [450, 565, 720],
  phase: [135, 180, 135, 100],
  pulse: [580, 375, 195],
  boss: [118, 144, 103],
  victory: [360, 460, 590, 710],
  defeat: [280, 180, 108],
};

export function soundEnabled() {
  return enabled;
}

export function toggleSound() {
  enabled = !enabled;
  try {
    localStorage.setItem(KEY, enabled ? "on" : "off");
  } catch {
    /* optional */
  }
  if (enabled) sound("ready", true);
  else {
    // Suspending freezes queued notes; closing discards them before the next unmute.
    if (context && context.state !== "closed") void context.close().catch(() => {});
    context = undefined;
  }
  return enabled;
}

export function unlockAudio() {
  if (!enabled) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  try {
    if (!context || context.state === "closed") {
      context = new Audio();
      nextBeat = null;
      nextShot = nextDeath = nextImpact = nextCore = nextShieldBreak = 0;
      lastMatch = null;
    }
    if (context.state !== "running") return context.resume().catch(() => {});
  } catch {
    /* play can continue without audio */
  }
}

// A mobile browser may suspend the context while a match is in the background.
// Resume within the next gesture, including the ordinary Continue button.
function recoverAudio() {
  if (enabled && context?.state !== "running") unlockAudio();
}
document.addEventListener("click", recoverAudio, true);
document.addEventListener("keydown", recoverAudio, true);

export function sound(kind, userAction = false) {
  if (!enabled) return;
  if (userAction) {
    const resume = unlockAudio();
    if (resume) {
      const requestedContext = context;
      void resume.then(() => { if (context === requestedContext) sound(kind); });
      return;
    }
  }
  if (!context || context.state !== "running") return;
  if (kind === "shield") {
    const now = context.currentTime;
    if (now < nextShieldBreak) return;
    nextShieldBreak = now + 0.22;
    voice(1450, 560, now, 0.075, 0.046, "triangle");
    voice(960, 245, now + 0.034, 0.14, 0.032, "sine");
  } else {
    const now = context.currentTime + 0.011;
    tones[kind].forEach((pitch, i) => voice(pitch, pitch, now + i * 0.083, 0.15, 0.055, "triangle"));
  }
}

function voice(startHz, endHz, time, length, volume, type) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(startHz, time);
  oscillator.frequency.exponentialRampToValueAtTime(endHz, time + length);
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(volume, time + 0.009);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(time);
  oscillator.stop(time + length + 0.01);
  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
}

const weapons = {
  single: [760, 210, "triangle"], slow: [1100, 640, "sine"],
  splash: [160, 48, "triangle"], dot: [340, 105, "sine"], chain: [880, 310, "sawtooth"],
  phagocyte: [215, 75, "triangle"], sniper: [1060, 250, "triangle"],
};
const impacts = {
  single: [300, 92, "triangle"], splash: [180, 52, "triangle"],
  chain: [730, 289, "triangle"], dot: [270, 118, "sine"], slow: [800, 480, "sine"],
};
const bass = [110, 87.31, 130.81, 98];
const motif = [0, 7, 12, 15, 7, 10, 5, 7];
let nextBeat = null, beat = 0, lastMatch = null, lastTick = 0;
let nextShot = 0, nextDeath = 0, nextImpact = 0, nextCore = 0, nextShieldBreak = 0;
const heard = new WeakSet();
const lastShot = new WeakMap();

export function combatAudio(match) {
  if (!enabled || !context || context.state !== "running") return;
  const now = context.currentTime;
  const earliestShot = lastMatch === match ? lastTick : match.time - 6;
  if (lastMatch !== match) nextBeat = null;
  lastMatch = match;
  lastTick = match.time;
  let impact;
  // Trigger from the same events as the artwork, even when a shot hits instantly.
  for (const effect of match.effects) {
    if (!effect.kind || heard.has(effect)) continue;
    heard.add(effect);
    if (effect.kind === "core-hit" && now >= nextCore) {
      voice(132, 36, now, 0.23, 0.11, "triangle");
      voice(410, 170, now + 0.03, 0.13, 0.045, "square");
      nextCore = now + 0.15;
    } else if (effect.kind === "impact") {
      if (effect.shieldBroken) sound("shield");
      else if (!impact || effect.shielded) impact = effect;
    } else if (effect.kind === "death" && (effect.boss || now >= nextDeath)) {
      voice(effect.boss ? 138 : 400, effect.boss ? 34 : 88, now, effect.boss ? 0.38 : 0.11, 0.047, "triangle");
      nextDeath = now + 0.1;
    }
  }
  if (impact && now >= nextImpact && now >= nextShieldBreak) {
    const [start, end, type] = impact.shielded ? [1260, 620, "triangle"] : impacts[impact.attack] || impacts.single;
    voice(start, end, now, 0.075, 0.045, type);
    nextImpact = now + 0.085;
  }
  for (let i = 0; i < match.towers.length + Number(!!match.hero); i++) {
    const tower = match.towers[i] || match.hero;
    if (tower.firedAt == null || tower.firedAt === lastShot.get(tower)) continue;
    lastShot.set(tower, tower.firedAt);
    if (now < nextShot || tower.firedAt < earliestShot) continue;
    const [start, end, type] = weapons[tower.id] || weapons[tower.type] || weapons.single;
    voice(start, end, now, 0.09, 0.038, type);
    nextShot = now + 0.095;
  }
  if (match.state !== "wave") {
    nextBeat = null;
    return;
  }
  if (nextBeat !== null && now + 0.1 < nextBeat) return;
  const boss = match.enemies.some(enemy => enemy.boss && enemy.hp > 0 && !enemy.escaped);
  const interval = boss ? 0.18 : 0.22;
  if (nextBeat === null || nextBeat < now - 0.75) {
    nextBeat = now;
    beat = 0;
  }
  // Keep the pulse on the audio clock even when frames arrive at uneven intervals.
  const missed = Math.max(0, Math.floor((now - nextBeat) / interval));
  nextBeat += missed * interval;
  beat = (beat + missed) % 32;
  while (nextBeat <= now + 0.1) {
    const start = Math.max(now, nextBeat);
    const root = bass[Math.floor(beat / 8) % bass.length];
    if (beat % 4 === 0) voice(root, root, start, 0.38, 0.036, "sine");
    if (beat % 2 === 0 || boss) {
      const note = root * 2 * 2 ** (motif[beat % 8] / 12);
      voice(note, note, start, 0.19, 0.016, "triangle");
    }
    if (beat % 4 === 2) voice(95, 42, start, 0.08, 0.024, "sine");
    beat = (beat + 1) % 32;
    nextBeat += interval;
  }
}
