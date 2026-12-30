// Quality profile shared by the playroom and the habitat.
// Phones start on tier 0 (no shadows, bloom, clearcoat or softbox light, 1x pixels, no MSAA);
// desktops start on tier 2. Every device also watches real frame time and steps the tier down
// when it cannot keep up, so the game stays playable on slow hardware.
import { renderer } from "clay";

function looksHandheld(): boolean {
    // Phones report a short CSS viewport (landscape height ~360-450) with a high pixel ratio.
    const shortSide = Math.min(window.innerWidth, window.innerHeight);
    return shortSide <= 760 && window.devicePixelRatio >= 1.8;
}

let tier: number = 2;
const handlers: (() => void)[] = [];
let watchReady = false;

export function qualityTier(): number {
    if (!watchReady) {
        watchReady = true;
        tier = looksHandheld() ? 0 : 2;
    }
    return tier;
}

/** True on the phone profile: cheaper lights, plain plastic materials, no shadows or glow. */
export function lowTier(): boolean {
    return qualityTier() === 0;
}

/** Registers a callback that re-applies its look whenever the tier changes. */
export function onTierChange(fn: () => void): void {
    handlers.push(fn);
}

/** Renderer-wide knobs for the current tier: drawing resolution and MSAA. */
export function applyQualityRenderer(): void {
    const t = qualityTier();
    if (t >= 2) {
        renderer.pixelRatio = Math.min(window.devicePixelRatio, 2);
        renderer.samples = 4;
    } else if (t === 1) {
        renderer.pixelRatio = Math.min(window.devicePixelRatio, 1.25);
        renderer.samples = 2;
    } else {
        // One pixel per CSS pixel with no multisampling: several times fewer pixels to shade on a phone.
        renderer.pixelRatio = 1;
        renderer.samples = 0;
    }
}

export function stepQualityDown(): boolean {
    const t = qualityTier();
    if (t <= 0) {
        return false;
    }
    tier = t === 2 ? 1 : 0;
    applyQualityRenderer();
    for (const fn of handlers) {
        fn();
    }
    return true;
}

// ---- frame-time watch ---------------------------------------------------------------------
const WINDOW_MS = 1800;
const SLOW_MS = 1000 / 34;
let lastNow = performance.now();
let windowStart = lastNow;
let windowFrames = 0;
let warmupMs = 2600;

/** Called every frame: downgrades the tier when average real frame time stays under ~30 fps. */
export function watchFrameTime(): void {
    const now = performance.now();
    const frameMs = now - lastNow;
    lastNow = now;
    // Ignore the first couple of seconds (asset uploads, first-time shader compiles).
    if (warmupMs > 0) {
        warmupMs -= frameMs;
        windowStart = now;
        windowFrames = 0;
        return;
    }
    // One stutter (garbage collection, model decode) should not trigger a downgrade by itself.
    if (frameMs > 400) {
        windowStart = now;
        windowFrames = 0;
        return;
    }
    windowFrames += 1;
    const elapsed = now - windowStart;
    if (elapsed >= WINDOW_MS) {
        const avg = elapsed / windowFrames;
        windowStart = now;
        windowFrames = 0;
        if (avg > SLOW_MS) {
            stepQualityDown();
        }
    }
}
