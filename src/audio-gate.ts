// Shared frame-slice gate so background audio synthesis pauses cleanly while heavy
// model/world loading runs, without creating an import cycle with boot-audio.ts.
import { task } from "clay";

let audioPaused = false;

/** Pauses background audio synthesis while heavy model/world loading slices are running. */
export function setAudioPaused(on: boolean): void {
    audioPaused = on;
}

/** Yields one frame, continuing to yield while another loader holds the frame budget. */
export async function waitAudioSlice(): Promise<void> {
    await task.wait();
    while (audioPaused) {
        await task.wait();
    }
}
