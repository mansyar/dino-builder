// Habitat soundscape: every creature voice, footstep, splash and the wind / underwater loops are
// synthesized after startup in small per-frame chunks (no audio files), matching the toy-game audio style.
import { AudioBuffer, audio } from "clay";
import { Audio, AudioListener, Vector3 } from "three";
import { waitAudioSlice } from "../audio-gate";
import type { DinoId } from "../game/config";
import { lowTier } from "../game/perf";


const listener = new AudioListener();
const ctx = listener.context;
const rate = ctx.sampleRate;
const TAU = Math.PI * 2;

type Sample = (t: number) => number;

const LOW_SYNTH_RATE = 16000;

/** Phones fill clips at 16 kHz (Web Audio resamples on playback) - three times fewer samples to compute. */
function synthRate(): number {
    const low = lowTier() ? LOW_SYNTH_RATE : rate;
    return low < rate ? low : rate;
}

/** Samples rendered per frame while filling a clip: short enough for slow phones, long enough to finish quickly. */
function chunkSize(): number {
    return lowTier() ? 700 : 4000;
}

async function synthAsync(duration: number, sample: Sample): Promise<AudioBuffer> {
    const sr = synthRate();
    const length = Math.max(1, Math.ceil(duration * sr));
    const buffer = ctx.createBuffer(1, length, sr);
    const data = buffer.getChannelData(0);
    const chunk = chunkSize();
    for (let start = 0; start < length; start += chunk) {
        const end = Math.min(length, start + chunk);
        for (let i = start; i < end; i++) {
            const value = sample(i / sr);
            data[i] = value > 1 ? 1 : value < -1 ? -1 : value;
        }
        await waitAudioSlice();
    }
    return buffer;
}

let noiseSeed = 424242;
function noise(): number {
    noiseSeed = (noiseSeed * 1103515245 + 12345) % 2147483648;
    return noiseSeed / 1073741824 - 1;
}

function makeCall(dur: number, f0: number, f1: number, vib: number, wobble: number, bright: number, breath: number): Promise<AudioBuffer> {
    let phase = 0;
    const sr = synthRate();
    return synthAsync(dur, (t) => {
        const u = t / dur;
        const f = f0 + (f1 - f0) * u + Math.sin(t * vib * TAU) * wobble;
        phase += (TAU * f) / sr;
        const s = Math.sin(phase) + bright * (Math.sin(phase * 2) * 0.45 + Math.sin(phase * 3) * 0.2);
        const env = Math.min(1, t / 0.045) * Math.min(1, (dur - t) / (dur * 0.38));
        return (s * 0.4 + noise() * breath) * env * (0.78 + 0.22 * Math.sin(TAU * 8.5 * t));
    });
}

/** Lazy, gentle outdoor soundscape loop (wind + bird chirps). */
function makeAmbient(): Promise<AudioBuffer> {
    const dur = 8;
    const chirps: number[][] = [[0.6, 2800, 0.16], [1.1, 3180, 0.12], [2.9, 2500, 0.18], [3.35, 2900, 0.13], [4.9, 3050, 0.15], [5.3, 2700, 0.12], [6.7, 3200, 0.17]];
    let lp = 0;
    return synthAsync(dur, (t) => {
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

function makeUnderwater(): Promise<AudioBuffer> {
    let lp = 0;
    return synthAsync(4, (t) => {
        lp = lp * 0.975 + noise() * 0.025;
        const hum = Math.sin(TAU * 62 * t) * 0.2 + Math.sin(TAU * 93 * t + 0.4) * 0.1;
        return hum * (0.8 + 0.2 * Math.sin(TAU * 0.4 * t)) + lp * 0.6;
    });
}

let clips: Record<string, AudioBuffer> = {};
let calls: Record<string, AudioBuffer> = {};
let windLoop: Audio | undefined = undefined;
let underLoop: Audio | undefined = undefined;
let built = false;
let loopsStarted = false;
let ambActive = false;
let ambUnder = false;

function applyAmbience(): void {
    const w = windLoop;
    const u = underLoop;
    if (w === undefined || u === undefined) {
        return;
    }
    if (ambActive && !loopsStarted) {
        loopsStarted = true;
        w.play();
        u.play();
    }
    w.setVolume(ambActive ? (ambUnder ? 0.05 : 0.3) : 0);
    u.setVolume(ambActive && ambUnder ? 0.32 : 0);
}

function wantsId(forIds: readonly DinoId[] | undefined, id: DinoId): boolean {
    if (forIds === undefined) {
        return true;
    }
    for (const b of forIds) {
        if (b === id) {
            return true;
        }
    }
    return false;
}

/** Synthesizes the habitat clips, loops and (only) the built species' voices once. Phones pass the built ids. */
export async function buildHabAudio(forIds?: readonly DinoId[]): Promise<void> {
    if (built) {
        return;
    }
    built = true;
    const c: Record<string, AudioBuffer> = {};
    c.step = await synthAsync(0.1, (t) => Math.sin(TAU * (92 * t - 130 * t * t)) * Math.exp(-t * 30) * 0.85 + noise() * 0.16 * Math.exp(-t * 55));
    c.hop = await synthAsync(0.28, (t) => {
        const f = 240 + 620 * t;
        return Math.sin(TAU * f * t) * Math.exp(-t * 9) * 0.62 + Math.sin(TAU * f * 2 * t) * Math.exp(-t * 16) * 0.14;
    });
    c.splash = await synthAsync(0.5, (t) => {
        return noise() * Math.exp(-t * 7.5) * 0.42 + Math.sin(TAU * (180 * t + 260 * t * t)) * Math.exp(-t * 11) * 0.3;
    });
    c.bubble = await synthAsync(0.16, (t) => {
        const f = 480 + 1900 * t;
        return Math.sin(TAU * f * t) * Math.exp(-t * 20) * 0.6;
    });
    c.chime = await synthAsync(0.85, (t) => {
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
    c.discover = await synthAsync(1.0, (t) => {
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
    c.photo = await synthAsync(0.24, (t) => {
        const clickA = Math.exp(-t * 170) * 0.85;
        const t2 = t - 0.075;
        const clickB = t2 > 0 ? Math.exp(-t2 * 130) * 0.7 : 0;
        const chirp = t2 > 0 ? Math.sin(TAU * (1500 + 900 * Math.min(0.09, t2)) * t2) * Math.exp(-t2 * 26) * 0.24 : 0;
        return noise() * (clickA + clickB) * 0.55 + clickA * 0.22 + chirp;
    });
    clips = c;

    const cl: Record<string, AudioBuffer> = {};
    if (wantsId(forIds, "trike")) cl.trike = await makeCall(0.52, 152, 118, 22, 10, 0.85, 0.05);
    if (wantsId(forIds, "trex")) cl.trex = await makeCall(0.72, 215, 138, 27, 16, 1.15, 0.08);
    if (wantsId(forIds, "brachio")) cl.brachio = await makeCall(0.95, 98, 130, 9, 6, 0.55, 0.02);
    if (wantsId(forIds, "steg")) cl.steg = await makeCall(0.44, 330, 250, 30, 14, 0.9, 0.04);
    if (wantsId(forIds, "ptero")) cl.ptero = await makeCall(0.36, 920, 560, 52, 60, 0.7, 0.24);
    if (wantsId(forIds, "sarc")) cl.sarc = await makeCall(0.44, 122, 78, 20, 12, 0.95, 0.3);
    if (wantsId(forIds, "mega")) cl.mega = await makeCall(0.62, 130, 98, 14, 18, 0.8, 0.06);
    if (wantsId(forIds, "anky")) cl.anky = await makeCall(0.5, 176, 132, 24, 12, 0.85, 0.06);
    if (wantsId(forIds, "para")) cl.para = await makeCall(0.72, 250, 180, 17, 9, 1.0, 0.03);
    calls = cl;

    const wind = await makeAmbient();
    const under = await makeUnderwater();
    windLoop = new Audio(listener).setBuffer(wind).setLoop(true).setVolume(0);
    underLoop = new Audio(listener).setBuffer(under).setLoop(true).setVolume(0);
    applyAmbience();
}

/** Starts / mixes the ambience loops (wind above water, muffled hum below). Safe before the clips finish building. */
export function habAmbience(underwater: boolean, active: boolean): void {
    ambUnder = underwater;
    ambActive = active;
    applyAmbience();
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
