import { expect, type Page } from "clay/test";
import { renderer } from "clay";
import "../../main";
import { debugBootReady, debugSetBuilt, debugState, resetProgress } from "../../src/game/game";
import { qualityTier, stepQualityDown } from "../../src/game/perf";
import { debugSetInputMode } from "../../src/game/inputMode";

// Quality tiers: desktop starts on 2 (MSAA, shadows, bloom, clearcoat), stepped down to 0
// (phone profile: no MSAA/shadows/bloom) and the game must keep working on the low tier.
export default async function run(page: Page): Promise<void> {
    for (let i = 0; i < 450 && !debugBootReady(); i++) {
        await page.step(2);
    }
    expect(debugBootReady()).toBeTruthy();
    expect(qualityTier()).toBe(2);
    expect(renderer.samples).toBe(4);
    expect(renderer.bloom.enabled).toBeTruthy();
    expect(renderer.shadowMap.enabled).toBeTruthy();
    await page.step(20);

    expect(stepQualityDown()).toBe(true);
    expect(qualityTier()).toBe(1);
    expect(renderer.samples).toBe(2);
    expect(renderer.bloom.enabled).toBeTruthy();
    await page.step(10);

    expect(stepQualityDown()).toBe(true);
    expect(qualityTier()).toBe(0);
    expect(renderer.samples).toBe(0);
    expect(renderer.pixelRatio).toBe(1);
    expect(renderer.bloom.enabled).toBeFalsy();
    expect(renderer.shadowMap.enabled).toBeFalsy();
    expect(stepQualityDown()).toBe(false);
    await page.step(10);

    // The low tier still builds and explores.
    resetProgress();
    await page.step(10);
    await page.locator(".btn-play").click({ steps: 4 });
    await page.step(70);
    expect(debugState().mode).toBe("build");
    await page.screenshot({ path: "low_build.png" });

    await page.locator(".home-btn").click({ steps: 4 });
    await page.step(40);
    expect(debugState().mode).toBe("pick");
    debugSetBuilt(["trex"]);
    await page.step(10);
    await page.locator(".btn-habitat").click({ steps: 4 });
    for (let i = 0; i < 150 && debugState().mode !== "habitat"; i++) {
        await page.step(4);
    }
    expect(debugState().mode).toBe("habitat");
    await page.step(60);
    expect(renderer.bloom.enabled).toBeFalsy();
    expect(renderer.shadowMap.enabled).toBeFalsy();
    await page.screenshot({ path: "low_habitat.png" });

    debugSetInputMode("touch");
    await page.step(4);
    await page.locator(".hab-home-btn").click({ steps: 4 });
    await page.step(40);
    expect(debugState().mode).toBe("pick");
    expect(renderer.bloom.enabled).toBeFalsy();
    expect(renderer.shadowMap.enabled).toBeFalsy();
    await page.screenshot({ path: "low_pick.png" });
    console.log("PERF OK");
}
