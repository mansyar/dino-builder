import { expect, type Page } from "clay/test";
import "../../main";
import { debugBootReady, debugState, resetProgress } from "../../src/game/game";

// Boot only loads the playroom and the first dino; the other dinos load on demand when the
// child flips to them (and never all at once with a whole-scene shader compile, which froze phones).
export default async function run(page: Page): Promise<void> {
    for (let i = 0; i < 300 && !debugBootReady(); i++) {
        await page.step(2);
    }
    expect(debugBootReady()).toBeTruthy();
    resetProgress();
    await page.step(24);
    expect(debugState().mode).toBe("pick");
    expect(debugState().dino).toBe("trike");
    expect(debugState().parts.length).toBe(6);

    // Flipping forward to a dino that was not built yet loads it on demand.
    await page.locator(".arrow-btn.arrow-next").click({ steps: 4 });
    for (let i = 0; i < 180 && debugState().dino !== "trex"; i++) {
        await page.step(2);
    }
    expect(debugState().dino).toBe("trex");
    await expect(page.locator(".dino-name")).toHaveText("T-Rex");
    expect(debugState().parts.length).toBe(6);
    await page.screenshot({ path: "lazy_trex.png" });

    // Two quick taps advance two dinos even while the first one is still loading.
    await page.locator(".arrow-btn.arrow-next").click({ steps: 2 });
    await page.step(1);
    await page.locator(".arrow-btn.arrow-next").click({ steps: 2 });
    for (let i = 0; i < 400 && debugState().dino !== "steg"; i++) {
        await page.step(2);
    }
    expect(debugState().dino).toBe("steg");
    await expect(page.locator(".dino-name")).toHaveText("Stegosaurus");

    // Going back to dinos that were already loaded is instant.
    await page.locator(".arrow-btn.arrow-prev").click({ steps: 4 });
    await page.step(4);
    expect(debugState().dino).toBe("brachio");
    await page.locator(".arrow-btn.arrow-prev").click({ steps: 4 });
    await page.step(4);
    expect(debugState().dino).toBe("trex");

    // And the loaded dino can be built as usual.
    await page.locator(".btn-play").click({ steps: 4 });
    await page.step(70);
    expect(debugState().mode).toBe("build");
    console.log("BOOT LAZY OK");
}
