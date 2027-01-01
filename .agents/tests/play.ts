// Play pack checks: Fetch (ball -> chasing friend -> returns), Star Hunt (land + underwater), Snack Time (pick + feed), persistence and Dino Book chips.
import "../../main";
import { expect, type Page } from "clay/test";
import { debugBootReady, debugSetBuilt, debugState, resetProgress } from "../../src/game/game";
import { habDebug, habLookAt, habSetPlayer, resetHabitatSave } from "../../src/habitat/habitat";
import { getHabSave } from "../../src/habitat/habSave";
import { foodPos, playDebug, starPos } from "../../src/habitat/play";
import { TREX_HOME_X, TREX_HOME_Z } from "../../src/habitat/ground";
import { debugSetInputMode } from "../../src/game/inputMode";

async function visible(page: Page, sel: string): Promise<boolean> {
    const box = await page.locator(sel).boundingBox();
    return box !== null && box !== undefined;
}

async function walkToTrex(page: Page): Promise<void> {
    habSetPlayer(TREX_HOME_X - 5.6, TREX_HOME_Z + 5.6, 0.6);
    await page.step(4);
    habLookAt(TREX_HOME_X, 2.2, TREX_HOME_Z);
    let follow = false;
    for (let i = 0; i < 90 && !follow; i++) {
        await page.step(6);
        const trex = habDebug().creatures.find((c) => c.id === "trex");
        if (trex !== undefined) {
            habLookAt(trex.x, 2.0, trex.z);
            if (trex.state === "follow") {
                follow = true;
            }
        }
    }
    expect(follow).toBe(true);
    await page.step(24);
}

async function waitBoot(page: Page): Promise<void> {
    for (let i = 0; i < 300 && !debugBootReady(); i++) {
        await page.step(2);
    }
    if (!debugBootReady()) {
        throw new Error("boot did not finish");
    }
}

export default async function render(page: Page): Promise<void> {
    await waitBoot(page);
    resetProgress();
    resetHabitatSave();
    debugSetBuilt(["trex", "trike"]);
    await page.step(40);
    await page.locator(".btn-habitat").click({ steps: 10 });
    for (let i = 0; i < 200 && debugState().mode !== "habitat"; i++) {
        await page.step(4);
    }
    await page.step(12);
    expect(debugState().mode).toBe("habitat");

    // HUD pills at spawn: 0 found of 2, 0 stars of 12, no action buttons yet.
    await expect(page.locator(".hab-found-text")).toHaveText("0 / 2");
    await expect(page.locator(".hab-stars-text")).toHaveText("0 / 12");
    expect(await visible(page, ".hab-play")).toBe(false);
    expect(await visible(page, ".hab-feed")).toBe(false);
    expect(playDebug(false).ball).toBe("none");
    debugSetInputMode("touch");
    await page.step(4);

    // ---- Fetch: meet a friend, the ball appears in hand and Throw! shows up.
    await walkToTrex(page);
    await page.screenshot({ path: "play_ready.png" });
    expect(await visible(page, ".hab-play")).toBe(true);
    expect(playDebug(false).ball).toBe("held");
    expect(playDebug(false).fetchCount).toBe(0);

    // Throw with the gamepad right bumper (b5), watch the friend chase and bring the ball back.
    await page.gamepad.press(5);
    await page.step(6);
    let sawFly = false;
    let sawChase = false;
    let sawCarry = false;
    let fetched = false;
    for (let i = 0; i < 220 && !fetched; i++) {
        await page.step(3);
        const p = playDebug(false);
        if (p.ball === "flying") sawFly = true;
        if (p.ball === "chase") sawChase = true;
        if (p.hasBall) {
            if (!sawCarry) {
                await page.screenshot({ path: "play_carry.png" });
            }
            sawCarry = true;
        }
        if (p.fetchCount > 0) fetched = true;
    }
    console.log("FETCH", sawFly, sawChase, sawCarry, fetched);
    expect(sawFly).toBe(true);
    expect(sawChase).toBe(true);
    expect(sawCarry).toBe(true);
    expect(fetched).toBe(true);
    expect(getHabSave().fetch).toBe(1);
    expect(playDebug(false).ball).toBe("held");

    // Back to touch mode for the on-screen Feed button checks below (the gamepad throw above
    // switched the HUD to gamepad hints).
    debugSetInputMode("touch");
    await page.step(4);

    // ---- Star Hunt: a land star and an underwater star.
    const s0 = starPos(0);
    expect(s0 !== undefined).toBe(true);
    if (s0 !== undefined) {
        habSetPlayer(s0.x - 3.2, s0.z + 0.4, 0.1);
        await page.step(4);
        habLookAt(s0.x, s0.y + 0.2, s0.z);
        await page.step(6);
        await page.screenshot({ path: "play_star.png" });
        expect(playDebug(false).stars).toBe(0);
        habSetPlayer(s0.x, s0.z, 0.1);
        await page.step(8);
        expect(playDebug(false).stars).toBe(1);
        await expect(page.locator(".hab-stars-text")).toHaveText("1 / 12");
        // Leaving and coming back does not collect it twice.
        habSetPlayer(s0.x + 6, s0.z + 6, 0);
        await page.step(6);
        habSetPlayer(s0.x, s0.z, 0.1);
        await page.step(8);
        expect(playDebug(false).stars).toBe(1);
    }
    const su = starPos(10);
    expect(su !== undefined).toBe(true);
    if (su !== undefined) {
        expect(su.under).toBe(true);
        habSetPlayer(su.x, su.z, 0.5);
        await page.step(20);
        expect(habDebug().swimming).toBe(true);
        expect(playDebug(true).stars).toBe(1);
        await page.keyboard.down("KeyC");
        let collected = false;
        for (let i = 0; i < 16 && !collected; i++) {
            await page.step(4);
            collected = playDebug(true).stars === 2;
        }
        await page.keyboard.up("KeyC");
        await page.step(4);
        await page.screenshot({ path: "play_under_star.png" });
        expect(playDebug(true).stars).toBe(2);
        expect(habDebug().underwater).toBe(true);
    }
    expect(getHabSave().stars.length).toBe(2);

    // ---- Snack Time: pick berries, then feed the friend (touch controls again after the C key dive).
    debugSetInputMode("touch");
    await page.step(4);
    habSetPlayer(2, 18, 1.22);
    await page.step(30);
    const f0 = foodPos(0);
    expect(f0 !== undefined).toBe(true);
    if (f0 !== undefined) {
        habSetPlayer(f0.x, f0.z, 0);
        await page.step(8);
        expect(playDebug(false).snack).toBe("berry");
        await expect(page.locator(".hab-snack-text")).toHaveText("berry in hand");
        expect(await visible(page, ".hab-snack")).toBe(true);
        await page.screenshot({ path: "play_snack.png" });
    }
    // Find a friend close enough to feed.
    let feedReady = false;
    for (let i = 0; i < 140 && !feedReady; i++) {
        await page.step(5);
        const near = habDebug().creatures.find((c) => c.petNear);
        if (near !== undefined) {
            habLookAt(near.x, 2.0, near.z);
            await page.step(2);
            feedReady = await visible(page, ".hab-feed");
        }
    }
    expect(feedReady).toBe(true);
    await page.locator(".hab-feed").click({ steps: 4 });
    await page.step(14);
    await page.screenshot({ path: "play_fed.png" });
    expect(playDebug(false).snack).toBe("");
    expect(playDebug(false).snacks).toBe(1);
    expect(getHabSave().snacks).toBe(1);
    expect(await visible(page, ".hab-feed")).toBe(false);
    const anyHappy = habDebug().creatures.some((c) => c.state === "happy");
    expect(anyHappy).toBe(true);

    // ---- Leave and re-enter: play progress persists, ball resets to hand/none, stars stay collected.
    await page.locator(".hab-home-btn").click({ steps: 10 });
    await page.step(60);
    expect(debugState().mode).toBe("pick");
    expect(habDebug().active).toBe(false);

    // Dino Book shows star + snack chips.
    await page.locator(".btn-album").click({ steps: 8 });
    await page.step(30);
    expect(debugState().mode).toBe("album");
    await expect(page.locator(".album-chip-count").first()).toContainText("2 / 12");
    await expect(page.locator(".album-chip-count").nth(1)).toContainText("1");
    await page.locator(".album-close").click({ steps: 8 });
    await page.step(30);

    await page.locator(".btn-habitat").click({ steps: 10 });
    for (let i = 0; i < 200 && debugState().mode !== "habitat"; i++) {
        await page.step(4);
    }
    await page.step(12);
    expect(debugState().mode).toBe("habitat");
    expect(playDebug(false).stars).toBe(2);
    expect(playDebug(false).snacks).toBe(1);
    expect(playDebug(false).fetchCount).toBe(1);
    expect(playDebug(false).snack).toBe("");
    await expect(page.locator(".hab-stars-text")).toHaveText("2 / 12");

    await page.locator(".hab-home-btn").click({ steps: 10 });
    await page.step(50);
    console.log("PLAY OK");
}
