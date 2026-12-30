// Memory-leak stress check: repeats the full Triceratops loop several times and then churns the
// shelf, play/home and turn buttons, printing renderer resource counters + DOM/audio counts after
// each stage. Resource counts should stay identical cycle to cycle; run alongside a process-memory
// sampler to watch working set / private bytes.
// Run: clay test .agents/tests/leak-stress.ts --size 960x540 --timeout 700
import "../../main";
import { debugBootReady, debugState, resetProgress } from "../../src/game/game";
import type { DebugPartInfo, DebugScrewInfo } from "../../src/game/game";
import { expect, type Page } from "clay/test";
import { audio, renderer } from "clay";

function partInfo(key: string): DebugPartInfo {
    const p = debugState().parts.find((q) => q.key === key);
    if (p === undefined) {
        throw new Error("missing part " + key);
    }
    return p;
}

function screwInfo(key: string): DebugScrewInfo {
    const s = debugState().screws.find((q) => q.key === key);
    if (s === undefined) {
        throw new Error("missing screw " + key);
    }
    return s;
}

function sample(tag: string): void {
    const mem = renderer.info.memory;
    const prog = renderer.info.programs;
    const nat = renderer.info.native;
    const gpu = renderer.info.gpu;
    const dom = document.querySelectorAll("*").length;
    console.log(
        "LEAK",
        tag,
        "geo", mem.geometries,
        "tex", mem.textures,
        "prog", prog.compiled,
        "pend", prog.pending,
        "objs", nat.objects,
        "mats", nat.materials,
        "natGeo", nat.geometries,
        "natTex", nat.textures,
        "res", nat.resources,
        "resBytes", nat.resourceBytes,
        "gpuBuf", gpu.retainedBuffers,
        "gpuBufBytes", gpu.retainedBufferBytes,
        "gpuTex", gpu.retainedTextures,
        "gpuTexBytes", gpu.retainedTextureBytes,
        "vertIdxBytes", gpu.vertexIndexBytes,
        "otherBufBytes", gpu.otherBufferBytes,
        "attachBytes", gpu.attachmentBytes,
        "otherTexBytes", gpu.otherTextureBytes,
        "dom", dom,
        "voices", audio.info.activeVoices,
        "stolen", audio.info.stolenVoices,
    );
}

async function dragPart(page: Page, key: string): Promise<void> {
    const p = partInfo(key);
    expect(p.state).toBe("tray");
    await page.mouse.move(p.x, p.y, { steps: 4 });
    await page.step(2);
    await page.mouse.down();
    await page.step(3);
    await page.mouse.move((p.x + p.tx) / 2 + 12, (p.y + p.ty) / 2 - 36, { steps: 8 });
    await page.mouse.move(p.tx, p.ty, { steps: 8 });
    await page.step(3);
    await page.mouse.up();
    await page.step(26);
    expect(partInfo(key).state).toBe("placed");
}

async function holdScrew(page: Page, key: string, frames: number): Promise<void> {
    const s = screwInfo(key);
    await page.mouse.move(s.x, s.y, { steps: 4 });
    await page.step(2);
    await page.mouse.down();
    await page.step(frames + 2);
    await page.mouse.up();
    await page.step(8);
}

async function tighten(page: Page, key: string): Promise<void> {
    expect(screwInfo(key).reachable).toBe(true);
    await holdScrew(page, key, 72);
    expect(screwInfo(key).state).toBe("tight");
}

async function oneCycle(page: Page): Promise<void> {
    await page.locator(".btn-play").click({ steps: 4 });
    await page.step(46);
    expect(debugState().mode).toBe("build");
    await tighten(page, "Body");
    for (const key of ["Head", "Tail", "LegFL", "LegFR", "LegBL", "LegBR"]) {
        await dragPart(page, key);
    }
    for (const key of ["Head", "Tail", "LegFL", "LegBL"]) {
        await tighten(page, key);
    }
    await page.step(30);
    expect(debugState().spinning).toBe(true);
    await page.step(100);
    expect(debugState().spinning).toBe(false);
    await tighten(page, "LegFR");
    await holdScrew(page, "LegBR", 72);
    expect(debugState().mode).toBe("celebrate");
    await page.step(300);
    expect(debugState().mode).toBe("built");
    await page.locator(".btn-apart").click();
    await page.step(45);
    expect(debugState().mode).toBe("takeapart");
    for (const key of ["Head", "Tail", "LegFL", "LegBL"]) {
        await holdScrew(page, key, 64);
        expect(screwInfo(key).state).toBe("blocked");
    }
    await page.step(130);
    expect(debugState().spinning).toBe(false);
    for (const key of ["LegFR", "LegBR"]) {
        await holdScrew(page, key, 64);
        expect(screwInfo(key).state).toBe("blocked");
    }
    await page.step(44);
    expect(debugState().mode).toBe("build");
    expect(debugState().yaw).toBe(0);
    await page.locator(".home-btn").click();
    await page.step(45);
    expect(debugState().mode).toBe("pick");
    await page.mouse.move(480, 270, { steps: 1 });
    await page.step(10);
}

async function waitBoot(page: Page): Promise<void> {
    for (let i = 0; i < 300 && !debugBootReady(); i++) {
        await page.step(2);
    }
    if (!debugBootReady()) {
        throw new Error("boot did not finish");
    }
}

export default async function run(page: Page): Promise<void> {
    await waitBoot(page);
    resetProgress();
    await page.step(30);
    sample("boot");

    for (let c = 1; c <= 4; c++) {
        await oneCycle(page);
        sample("cycle" + c);
    }

    // Shelf flipping: 3 full laps through the 4 dinos.
    for (let lap = 0; lap < 3; lap++) {
        for (let k = 0; k < 4; k++) {
            await page.locator(".arrow-btn.arrow-next").click({ steps: 3 });
            await page.step(14);
        }
    }
    await page.step(30);
    sample("shelf");

    // Play then leave immediately, several times.
    for (let k = 0; k < 10; k++) {
        await page.locator(".btn-play").click({ steps: 3 });
        await page.step(24);
        await page.locator(".home-btn").click({ steps: 3 });
        await page.step(24);
    }
    await page.step(30);
    sample("playhome");

    // Turn button repeatedly while in build mode.
    await page.locator(".btn-play").click({ steps: 3 });
    await page.step(30);
    for (let k = 0; k < 4; k++) {
        await page.locator(".turn-btn").click({ steps: 3 });
        await page.step(118);
    }
    await page.locator(".home-btn").click();
    await page.step(30);
    await page.mouse.move(480, 270, { steps: 1 });
    await page.step(20);
    sample("final");
    expect(debugState().mode).toBe("pick");
}
