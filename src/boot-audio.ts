// Synthesizes every sound after startup in small per-frame chunks, one builder at a time, so the
// two-second top-level setup budget stays free (phones run the script code in a slower interpreter).
import { task } from "clay";
import { buildGameAudio } from "./game/audio";
import { buildHabAudio } from "./habitat/habAudio";

async function run(): Promise<void> {
    await task.wait();
    await buildGameAudio();
    await buildHabAudio();
}

/** Starts the background audio builder once setup has finished. */
export function bootAudio(): void {
    run();
}
