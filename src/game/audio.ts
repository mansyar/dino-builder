// All toy sounds are synthesized after startup in small per-frame chunks (no audio files), so the
// top-level setup stays well inside Clay's two-second script budget on phones.
import { AudioBuffer, audio } from "clay";
import { AudioListener } from "three";
import { waitAudioSlice } from "../audio-gate";
import { lowTier } from "./perf";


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

let noiseSeed = 97531;
function noise(): number {
    noiseSeed = (noiseSeed * 1103515245 + 12345) % 2147483648;
    return (noiseSeed / 1073741824) - 1;
}

let clips: Record<string, AudioBuffer> = {};
let built = false;

/** Synthesizes every toy sound once, yielding to Clay between chunks. Called by the boot scheduler after setup. */
export async function buildGameAudio(): Promise<void> {
    if (built) {
        return;
    }
    built = true;
    const c: Record<string, AudioBuffer> = {};

    c.click = await synthAsync(0.14, (t) => {
        const f = 620 - 1700 * t;
        return Math.sin(TAU * f * t) * Math.exp(-t * 30) * 0.85 + noise() * Math.exp(-t * 150) * 0.3;
    });

    c.tick = await synthAsync(0.05, (t) => {
        return Math.sin(TAU * 2250 * t) * Math.exp(-t * 150) * 0.6 + Math.sin(TAU * 3400 * t) * Math.exp(-t * 220) * 0.25;
    });

    c.clack = await synthAsync(0.26, (t) => {
        const tone = Math.sin(TAU * 1480 * t) * 0.65 + Math.sin(TAU * 2360 * t) * 0.42 + Math.sin(TAU * 3310 * t) * 0.22;
        return tone * Math.exp(-t * 36) + noise() * 0.45 * Math.exp(-t * 140);
    });

    c.pop = await synthAsync(0.2, (t) => {
        const env = Math.exp(-t * 20);
        return Math.sin(TAU * (290 * t + 1300 * t * t)) * env * 0.85 + noise() * 0.2 * Math.exp(-t * 70);
    });

    c.thud = await synthAsync(0.18, (t) => {
        return Math.sin(TAU * (160 * t - 280 * t * t)) * Math.exp(-t * 26) * 0.9;
    });

    c.tada = await synthAsync(1.6, (t) => {
        const freqs: number[] = [523.25, 659.25, 783.99, 1046.5, 1318.5];
        const starts: number[] = [0, 0.11, 0.22, 0.34, 0.52];
        let sum = 0;
        for (let i = 0; i < freqs.length; i++) {
            const f = freqs[i] ?? 523.25;
            const t0 = starts[i] ?? 0;
            if (t >= t0) {
                const d = t - t0;
                sum += (Math.sin(TAU * f * d) + 0.38 * Math.sin(TAU * 2 * f * d) * Math.exp(-d * 5)) * Math.exp(-d * 3.6) * 0.3;
            }
        }
        return sum;
    });

    c.star = await synthAsync(1.0, (t) => {
        const freqs: number[] = [1568, 2093, 2637, 3136];
        let sum = 0;
        for (let i = 0; i < freqs.length; i++) {
            const t0 = i * 0.07;
            const f = freqs[i] ?? 1568;
            if (t >= t0) {
                const d = t - t0;
                sum += (Math.sin(TAU * f * d) + 0.3 * Math.sin(TAU * 2.01 * f * d) * Math.exp(-d * 8)) * Math.exp(-d * 8.5) * 0.26;
            }
        }
        return sum;
    });

    let roarPhase = 0;
    c.roar = await synthAsync(1.0, (t) => {
        const freq = 168 - 88 * t + Math.sin(t * 168) * 9 + Math.sin(t * 41) * 6;
        roarPhase += (TAU * freq) / rate;
        let growl = 0;
        for (let k = 1; k <= 9; k++) {
            growl += Math.sin(roarPhase * k) / (k * 1.12);
        }
        growl = Math.tanh(growl * 1.7);
        const attack = Math.min(1, t / 0.05);
        const env = attack * Math.exp(-Math.max(0, t - 0.14) * 2.7);
        const breath = noise() * 0.2 * (0.5 + 0.5 * Math.sin(t * 95));
        return growl * env * 0.5 + breath * attack * Math.exp(-Math.max(0, t - 0.1) * 2.2);
    });

    // Rising "wheee" for the dino turning around on the mat.
    let whooshPhase = 0;
    c.whoosh = await synthAsync(0.85, (t) => {
        const u = t / 0.85;
        const freq = 230 + 460 * u * u;
        whooshPhase += (TAU * freq) / rate;
        const env = Math.min(1, t / 0.1) * Math.min(1, (0.85 - t) / 0.3);
        return (Math.sin(whooshPhase + 0.25 * Math.sin(u * 30)) * 0.5 + noise() * 0.07) * env * 0.7;
    });

    clips = c;
}

export function sfx(name: string, volume: number = 1, pitch: number = 1): void {
    const clip = clips[name];
    if (clip === undefined) {
        return;
    }
    const v = volume * 0.8;
    audio.playOneShot(clip, v > 1 ? 1 : v, undefined, pitch);
}
