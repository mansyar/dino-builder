// Synthesizes every sound after startup in small per-frame chunks, strictly serialized with
// model/world loading so two tasks never split Clay's two-second per-frame script budget on phones.
import { setAudioPaused as gatePause, waitAudioSlice } from "./audio-gate";
import { buildGameAudio } from "./game/audio";
import { buildHabAudio } from "./habitat/habAudio";

let gameStarted = false;
let habStarted = false;

export function setAudioPaused(on: boolean): void {
    gatePause(on);
}

async function runGameAudio(): Promise<void> {
    await waitAudioSlice();
    await buildGameAudio();
}

async function runHabAudio(): Promise<void> {
    await waitAudioSlice();
    await buildHabAudio();
}

/** Starts synthesizing playroom SFX once bootRuntimes finishes. */
export function startGameAudio(): void {
    if (gameStarted) {
        return;
    }
    gameStarted = true;
    runGameAudio();
}

/** Starts synthesizing habitat SFX & ambience once the habitat opens. */
export function startHabAudio(): void {
    if (habStarted) {
        return;
    }
    habStarted = true;
    runHabAudio();
}

/** Kept as a safe no-op entry hook; game.ts triggers startGameAudio() after bootRuntimes(). */
export function bootAudio(): void {
    // Intentionally deferred until bootRuntimes() finishes so loaders never fight for the 2s budget.
}
