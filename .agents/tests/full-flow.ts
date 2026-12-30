// End-to-end check of the whole Dino Builder loop:
// pick -> tighten body -> drag 6 parts in -> tighten the near-side screws -> dino turns itself around
// -> tighten the far-side screws -> celebrate -> built -> take apart (with another turn) -> picker.
// Run: clay test .agents/tests/full-flow.ts --size 1280x720 --timeout 300
import "../../main";
import { debugBootReady, debugState, resetProgress } from "../../src/game/game";
import type { DebugPartInfo, DebugScrewInfo } from "../../src/game/game";
import { expect, type Page } from "clay/test";

const NEAR_LEGS: string[] = ["LegFL", "LegBL"];
const FAR_LEGS: string[] = ["LegFR", "LegBR"];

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

async function dragPart(page: Page, key: string): Promise<void> {
    const p = partInfo(key);
    expect(p.state).toBe("tray");
    await page.mouse.move(p.x, p.y, { steps: 4 });
    await page.step(2);
    await page.mouse.down();
    await page.step(3);
    expect(partInfo(key).state).toBe("drag");
    await page.mouse.move((p.x + p.tx) / 2 + 12, (p.y + p.ty) / 2 - 36, { steps: 8 });
    await page.mouse.move(p.tx, p.ty, { steps: 8 });
    await page.step(3);
    await page.mouse.up();
    await page.step(26);
    expect(partInfo(key).state).toBe("placed");
    expect(screwInfo(key).state).toBe("loose");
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
    expect(screwInfo(key).p).toBe(1);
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
    expect(debugState().mode).toBe("pick");
    resetProgress();
    await page.step(8);
    await page.locator(".btn-play").click({ steps: 6 });
    await page.step(50);
    expect(debugState().mode).toBe("build");

    // Turn button: the kid can flip the dino by hand whenever they like.
    const headBefore = partInfo("Head");
    await page.locator(".turn-btn").click({ steps: 4 });
    await page.step(8);
    expect(debugState().spinning).toBe(true);
    await page.step(70);
    expect(debugState().yaw).toBeCloseTo(Math.PI, 3);
    expect(debugState().spinning).toBe(false);
    // Tray parts stay put on the mat while the dino turns.
    const headTurned = partInfo("Head");
    // (a couple of pixels of drift is just the camera still settling after the view change)
    expect(headTurned.x).toBeCloseTo(headBefore.x, -1);
    expect(headTurned.y).toBeCloseTo(headBefore.y, -1);
    // Parts can still be dragged in while the dino faces the other way.
    await dragPart(page, "Head");
    await page.screenshot({ path: "turned_manual.png" });
    // A second press turns it back.
    await page.locator(".turn-btn").click({ steps: 4 });
    await page.step(8);
    expect(debugState().spinning).toBe(true);
    await page.step(70);
    expect(debugState().spinning).toBe(false);
    expect(debugState().yaw).toBe(0); // a full 360° turn wraps back to facing forward

    // The body screw can be tightened right away, before any part is dragged in.
    await tighten(page, "Body");

    // Parts snap in one by one, each brings its own loose screw.
    const order: string[] = ["Tail", "LegFL", "LegFR", "LegBL", "LegBR"];
    for (const key of order) {
        await dragPart(page, key);
    }
    await page.screenshot({ path: "all_placed.png" });

    // The two far-side pink screws are behind the body: not reachable until the dino turns.
    for (const key of FAR_LEGS) {
        expect(screwInfo(key).reachable).toBe(false);
    }
    for (const key of ["Head", "Tail", "LegFL", "LegBL"]) {
        expect(screwInfo(key).reachable).toBe(true);
    }

    // Pressing a hidden far-side screw must do nothing (no tightening through the body).
    const hidden = screwInfo("LegFR");
    await page.mouse.move(hidden.x, hidden.y, { steps: 4 });
    await page.mouse.down();
    await page.step(80);
    await page.mouse.up();
    await page.step(6);
    expect(screwInfo("LegFR").p).toBe(0);
    expect(screwInfo("LegFR").state).toBe("loose");
    expect(debugState().yaw).toBe(0);

    // Tighten every screw that faces the camera; the dino must not celebrate yet.
    for (const key of ["Head", "Tail", "LegFL", "LegBL"]) {
        await tighten(page, key);
        expect(debugState().mode).toBe("build");
    }
    await page.screenshot({ path: "before_turn.png" });

    // Only far-side screws are left -> after a short pause the dino turns itself 180°.
    expect(debugState().spinning).toBe(false);
    await page.step(30);
    expect(debugState().spinning).toBe(true);
    await page.step(100);
    expect(debugState().yaw).toBeCloseTo(Math.PI, 3);
    expect(debugState().spinning).toBe(false);
    for (const key of FAR_LEGS) {
        expect(screwInfo(key).reachable).toBe(true);
    }
    for (const key of NEAR_LEGS) {
        expect(screwInfo(key).reachable).toBe(false);
    }
    await page.screenshot({ path: "turned_around.png" });

    // Now the other two pink screws face the camera; the very last one starts the celebration.
    await tighten(page, "LegFR");
    expect(debugState().mode).toBe("build");
    await holdScrew(page, "LegBR", 72);
    expect(debugState().mode).toBe("celebrate");
    await page.step(40);
    await page.screenshot({ path: "celebrate.png" });
    await page.step(260);
    expect(debugState().mode).toBe("built");
    await page.screenshot({ path: "built.png" });

    // Take apart: unscrew the four near-side screws, the dino turns, unscrew the last two.
    await page.locator(".btn-apart").click();
    await page.step(45);
    expect(debugState().mode).toBe("takeapart");
    for (const key of ["Head", "Tail", "LegFL", "LegBL"]) {
        await holdScrew(page, key, 64);
        expect(screwInfo(key).state).toBe("blocked");
    }
    await page.step(130);
    expect(debugState().yaw).toBeCloseTo(Math.PI, 3);
    await page.screenshot({ path: "turned_takeapart.png" });
    for (const key of FAR_LEGS) {
        expect(screwInfo(key).reachable).toBe(true);
        await holdScrew(page, key, 64);
        expect(screwInfo(key).state).toBe("blocked");
    }
    await page.step(44);
    expect(partInfo("Head").state).toBe("tray");
    expect(partInfo("LegBR").state).toBe("tray");
    expect(debugState().mode).toBe("build");
    expect(debugState().yaw).toBe(0);
    await page.screenshot({ path: "after_takeapart.png" });

    // Home button returns to the picker, which now shows the earned sticker.
    await page.locator(".home-btn").click();
    await page.step(45);
    expect(debugState().mode).toBe("pick");
    await expect(page.locator(".btn-play")).toHaveText("BUILD AGAIN!");
    await page.screenshot({ path: "pick_again.png" });
}
