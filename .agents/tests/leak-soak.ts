// Idle soak: sits on the picker screen for 100 s of game time (6000 frames) and prints renderer
// counters every 10 s. Run with an external memory sampler to see whether process memory plateaus.
// Run: clay test .agents/tests/leak-soak.ts --size 1280x720 --timeout 300
import "../../main";
import { debugBootReady, debugState } from "../../src/game/game";
import { expect, type Page } from "clay/test";
import { audio, renderer } from "clay";

function sample(tag: string): void {
    const mem = renderer.info.memory;
    const prog = renderer.info.programs;
    const nat = renderer.info.native;
    const gpu = renderer.info.gpu;
    console.log(
        "SOAK",
        tag,
        "geo", mem.geometries,
        "tex", mem.textures,
        "prog", prog.compiled,
        "objs", nat.objects,
        "mats", nat.materials,
        "res", nat.resources,
        "resBytes", nat.resourceBytes,
        "gpuBuf", gpu.retainedBuffers,
        "gpuBufBytes", gpu.retainedBufferBytes,
        "gpuTex", gpu.retainedTextures,
        "gpuTexBytes", gpu.retainedTextureBytes,
        "dom", document.querySelectorAll("*").length,
        "voices", audio.info.activeVoices,
    );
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
    await page.step(60);
    expect(debugState().mode).toBe("pick");
    sample("t0");
    for (let block = 1; block <= 10; block++) {
        await page.step(600);
        sample("t" + block * 10 + "s");
    }
    expect(debugState().mode).toBe("pick");
}
