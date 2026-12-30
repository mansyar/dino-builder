// Synthesizes every sound after startup in small per-frame chunks, one builder at a time, so the
// two-second top-level setup budget stays free (phones run the script code in a slower interpreter).
import { task } from "clay";
import { trace } from "./boot-trace";
import { buildGameAudio } from "./game/audio";
import { buildHabAudio } from "./habitat/habAudio";

async function run(): Promise<void> {
    trace("audioBoot-enter");
    await task.wait();
    trace("audioBoot-wake");
    await buildGameAudio();
    trace("audioBoot-game-done");
    await buildHabAudio();
    trace("audioBoot-hab-done");
}

/** Starts the background audio builder once setup has finished. */
export function bootAudio(): void {
    run();
}
