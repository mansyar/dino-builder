// Habitat soundscape: every creature voice, footstep, splash and the wind / underwater loops are
// synthesized once at startup (no audio files), matching the toy-game audio style.
import { AudioBuffer, audio } from "clay";
import { Audio, AudioListener, Vector3 } from "three";
import type { DinoId } from "../game/config";

const listener = new AudioListener();
const ctx = listener.context;
const rate = ctx.sampleRate;
const TAU = Math.PI * 2;

type Sample = (t: number) => number;

function synth(duration: number, sample: Sample): AudioBuffer {
    const length = Math.max(1, Math.ceil(duration * rate));
    const buffer = ctx.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
        const value = sample(i / rate);
        data[i] = value > 1 ? 1 : value < -1 ? -1 : value;
    }
    return buffer;
}

let noiseSeed = 424242;
function noise(): number {
    noiseSeed = (noiseSeed * 1103515245 + 12345) % 2147483648;
    return noiseSeed / 1073741824 - 1;
}

function makeCall(dur: number, f0: number, f1: number, vib: number, wobble: number, bright: number, breath: number): AudioBuffer {
    let phase = 0;
    return synth(dur, (t) => {
        const u = t / dur;
        const f = f0 + (f1 - f0) * u + Math.sin(t * vib * TAU) * wobble;
        phase += (TAU * f) / rate;
        const s = Math.sin(phase) + bright * (Math.sin(phase * 2) * 0.45 + Math.sin(phase * 3) * 0.2);
        const env = Math.min(1, t / 0.045) * Math.min(1, (dur - t) / (dur * 0.38));
        return (s * 0.4 + noise() * breath) * env * (0.78 + 0.22 * Math.sin(TAU * 8.5 * t));
    });
}

const step = synth(0.1, (t) => Math.sin(TAU * (92 * t - 130 * t * t)) * Math.exp(-t * 30) * 0.85 + noise() * 0.16 * Math.exp(-t * 55));
const hop = synth(0.28, (t) => {
    const f = 240 + 620 * t;
    return Math.sin(TAU * f * t) * Math.exp(-t * 9) * 0.62 + Math.sin(TAU * f * 2 * t) * Math.exp(-t * 16) * 0.14;
});
const splash = synth(0.5, (t) => {
    return noise() * Math.exp(-t * 7.5) * 0.42 + Math.sin(TAU * (180 * t + 260 * t * t)) * Math.exp(-t * 11) * 0.3;
});
const bubble = synth(0.16, (t) => {
    const f = 480 + 1900 * t;
    return Math.sin(TAU * f * t) * Math.exp(-t * 20) * 0.6;
});
const chime = synth(0.85, (t) => {
    const freqs: number[] = [880, 1174.7, 1568];
    let sum = 0;
    for (let i = 0; i < freqs.length; i++) {
        const t0 = i * 0.065;
        if (t >= t0) {
            const d = t - t0;
            const f = freqs[i] ?? 880;
            sum += (Math.sin(TAU * f * d) + 0.25 * Math.sin(TAU * 2 * f * d) * Math.exp(-d * 9)) * Math.exp(-d * 6.5) * 0.3;
        }
    }
    return sum;
});
const discover = synth(1.0, (t) => {
    const freqs: number[] = [659.3, 880, 1174.7, 1568];
    let sum = 0;
    for (let i = 0; i < freqs.length; i++) {
        const t0 = i * 0.085;
        if (t >= t0) {
            const d = t - t0;
            const f = freqs[i] ?? 659;
            sum += (Math.sin(TAU * f * d) + 0.3 * Math.sin(TAU * 2 * f * d) * Math.exp(-d * 7)) * Math.exp(-d * 3.8) * 0.3;
        }
    }
    return sum;
});

// Camera shutter: two soft clicks and a tiny spring chirp.
const photo = synth(0.24, (t) => {
    const clickA = Math.exp(-t * 170) * 0.85;
    const t2 = t - 0.075;
    const clickB = t2 > 0 ? Math.exp(-t2 * 130) * 0.7 : 0;
    const chirp = t2 > 0 ? Math.sin(TAU * (1500 + 900 * Math.min(0.09, t2)) * t2) * Math.exp(-t2 * 26) * 0.24 : 0;
    return noise() * (clickA + clickB) * 0.55 + clickA * 0.22 + chirp;
});

const calls: Record<string, AudioBuffer> = {
    trike: makeCall(0.52, 152, 118, 22, 10, 0.85, 0.05),
    trex: makeCall(0.72, 215, 138, 27, 16, 1.15, 0.08),
    brachio: makeCall(0.95, 98, 130, 9, 6, 0.55, 0.02),
    steg: makeCall(0.44, 330, 250, 30, 14, 0.9, 0.04),
    ptero: makeCall(0.36, 920, 560, 52, 60, 0.7, 0.24),
    sarc: makeCall(0.44, 122, 78, 20, 12, 0.95, 0.3),
    mega: makeCall(0.62, 130, 98, 14, 18, 0.8, 0.06),
    anky: makeCall(0.5, 176, 132, 24, 12, 0.85, 0.06),
    para: makeCall(0.72, 250, 180, 17, 9, 1.0, 0.03),
};

const clips: Record<string, AudioBuffer> = {
    step: step,
    hop: hop,
    splash: splash,
    bubble: bubble,
    chime: chime,
    discover: discover,
    photo: photo,
};

/** Makes a lazy, gentle outdoor soundscape loop (wind + bird chirps). */
function makeAmbient(): AudioBuffer {
    const dur = 8;
    const chirps: number[][] = [[0.6, 2800, 0.16], [1.1, 3180, 0.12], [2.9, 2500, 0.18], [3.35, 2900, 0.13], [4.9, 3050, 0.15], [5.3, 2700, 0.12], [6.7, 3200, 0.17]];
    let lp = 0;
    let ci = 0;
    let cPhase = 0;
    return synth(dur, (t) => {
        lp = lp * 0.94 + noise() * 0.06;
        const wind = lp * 0.55 * (0.65 + 0.35 * Math.sin(TAU * 0.13 * t + 0.7));
        let birds = 0;
        for (let i = 0; i < chirps.length; i++) {
            const c = chirps[i];
            if (c === undefined) {
                continue;
            }
            const t0 = c[0] ?? 0;
            const d = t - t0;
            const len = (c[2] ?? 0.15) * 2.2;
            if (d > 0 && d < len) {
                const f = (c[1] ?? 2800) + Math.sin(TAU * 26 * d) * 320;
                birds += Math.sin(TAU * f * d) * Math.exp(-d * 14) * 0.16;
            }
        }
        return wind * 0.5 + birds;
    });
}

function makeUnderwater(): AudioBuffer {
    let lp = 0;
    return synth(4, (t) => {
        lp = lp * 0.975 + noise() * 0.025;
        const hum = Math.sin(TAU * 62 * t) * 0.2 + Math.sin(TAU * 93 * t + 0.4) * 0.1;
        return hum * (0.8 + 0.2 * Math.sin(TAU * 0.4 * t)) + lp * 0.6;
    });
}

const windLoop = new Audio(listener).setBuffer(makeAmbient()).setLoop(true).setVolume(0);
const underLoop = new Audio(listener).setBuffer(makeUnderwater()).setLoop(true).setVolume(0);
let loopsStarted = false;

/** Starts / mixes the ambience loops (wind above water, muffled hum below). */
export function habAmbience(underwater: boolean, active: boolean): void {
    if (active && !loopsStarted) {
        loopsStarted = true;
        windLoop.play();
        underLoop.play();
    }
    windLoop.setVolume(active ? (underwater ? 0.05 : 0.3) : 0);
    underLoop.setVolume(active && underwater ? 0.32 : 0);
}

function play(name: string, volume: number, pitch: number, x: number, y: number, z: number, positional: boolean): void {
    const clip = clips[name];
    if (clip === undefined) {
        return;
    }
    const v = volume > 1 ? 1 : volume;
    if (positional) {
        audio.playOneShot(clip, v, new Vector3(x, y, z), pitch);
    } else {
        audio.playOneShot(clip, v, undefined, pitch);
    }
}

export function habSfx(name: string, volume: number, pitch: number = 1, x: number = 0, y: number = 0, z: number = 0): void {
    play(name, volume, pitch, x, y, z, true);
}

export function habUiSfx(name: string, volume: number, pitch: number = 1): void {
    play(name, volume, pitch, 0, 0, 0, false);
}

/** Positional creature voice: each species has its own playful synthesized call. */
export function creatureCall(id: DinoId, volume: number, pitch: number, x: number, y: number, z: number): void {
    const clip = calls[id];
    if (clip === undefined) {
        return;
    }
    audio.playOneShot(clip, volume > 1 ? 1 : volume, new Vector3(x, y, z), pitch);
}
