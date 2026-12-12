// Sound.js: sound effects made with the Web Audio API, so the game needs no audio files.
// The mute choice is remembered between visits.

const KEY = "ludo.muted";

let ctx = null;
let master = null;
let noiseBuffer = null;
let muted = false;
try {
    muted = localStorage.getItem(KEY) === "1";
} catch {
    // Storage can be blocked. Sound simply starts on.
}

// The audio context is created on first use, which always follows a click or key press.
function audio() {
    if (muted) return null;
    if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
        master = ctx.createGain();
        master.gain.value = 0.6;
        master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => { });
    return ctx;
}

function tone({ freq, to = freq, type = "sine", start = 0, dur = 0.15, vol = 0.25 }) {
    const c = audio();
    if (!c) return;
    const t = c.currentTime + start;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
}

function noise({ start = 0, dur = 0.05, vol = 0.2, freq = 1800 }) {
    const c = audio();
    if (!c) return;
    if (!noiseBuffer) {
        noiseBuffer = c.createBuffer(1, c.sampleRate / 2, c.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const t = c.currentTime + start;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = c.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = 1.2;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
}

export const sfx = {
    // Dice rattling in a cup.
    roll() {
        for (let i = 0; i < 9; i++) noise({ start: i * 0.075, dur: 0.05, vol: 0.18 + Math.random() * 0.1, freq: 900 + Math.random() * 2200 });
    },
    // Dice hitting the table.
    land() {
        tone({ freq: 180, to: 70, type: "triangle", dur: 0.18, vol: 0.35 });
        noise({ dur: 0.06, vol: 0.2, freq: 600 });
    },
    // One hop of a pawn. The pitch climbs with each square of the same move.
    hop(k = 0) {
        tone({ freq: 420 + Math.min(k, 8) * 40, to: 300 + Math.min(k, 8) * 30, type: "triangle", dur: 0.09, vol: 0.18 });
    },
    capture() {
        tone({ freq: 520, to: 110, type: "sawtooth", dur: 0.4, vol: 0.18 });
        noise({ dur: 0.15, vol: 0.18, freq: 2500 });
    },
    finish() {
        [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: "triangle", start: i * 0.09, dur: 0.22, vol: 0.22 }));
    },
    win() {
        [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone({ freq: f, type: "square", start: i * 0.13, dur: 0.28, vol: 0.12 }));
    },
};

export const isMuted = () => muted;

export function setMuted(value) {
    muted = value;
    try {
        localStorage.setItem(KEY, value ? "1" : "0");
    } catch {
        // Not saved, still muted for this visit.
    }
}