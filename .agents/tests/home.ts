// Dino Home & Friends (phase 1) + control-type aware HUD checks:
// friend hearts fill from pet / brush / feed / fetch, the Dino Home meadow gets a nest per built dino,
// the Dino Book shows hearts + the Best Friends badge, and the habitat HUD shows only the hints and
// controls of the input device used last (keyboard, gamepad or touch).
import { expect, type Page } from "clay/test";
import "../../main";
import { debugBootReady, debugSetBuilt, debugState, resetProgress } from "../../src/game/game";
import { habDebug, habLookAt, habSetPlayer, resetHabitatSave } from "../../src/habitat/habitat";
import { getHabSave } from "../../src/habitat/habSave";
import { debugSetInputMode } from "../../src/game/inputMode";
import { HOME_X, HOME_Z, TREX_HOME_X, TREX_HOME_Z, TRIKE_HOME_X, TRIKE_HOME_Z, groundH } from "../../src/habitat/ground";
import { foodPos, playDebug } from "../../src/habitat/play";

async function waitBoot(page: Page): Promise<void> {
    for (let i = 0; i < 300 && !debugBootReady(); i++) {
        await page.step(2);
    }
    if (!debugBootReady()) {
        throw new Error("boot did not finish");
    }
}

async function visible(page: Page, sel: string): Promise<boolean> {
    const box = await page.locator(sel).first().boundingBox();
    return box !== null && box !== undefined;
}

async function enterHabitat(page: Page, first: boolean): Promise<void> {
    await page.locator(".btn-habitat").click({ steps: 4 });
    for (let i = 0; i < 260 && debugState().mode !== "habitat"; i++) {
        await page.step(4);
    }
    expect(debugState().mode).toBe("habitat");
    await page.step(first ? 30 : 12);
}

async function approach(page: Page, homeX: number, homeZ: number, id: string): Promise<void> {
    debugSetInputMode("keyboard");
    habSetPlayer(homeX - 5.6, homeZ + 5.6, 0.6);
    await page.step(4);
    habLookAt(homeX, 1.6, homeZ);
    let ok = false;
    for (let i = 0; i < 160 && !ok; i++) {
        await page.step(6);
        const list = habDebug().creatures;
        for (const c of list) {
            if (c.id === id) {
                habLookAt(c.x, c.y + 0.7, c.z);
                if (c.petNear) {
                    ok = true;
                }
            }
        }
    }
    expect(ok).toBe(true);
    await page.step(4);
}

async function waitPetNear(page: Page, id: string): Promise<void> {
    let ok = false;
    for (let i = 0; i < 220 && !ok; i++) {
        await page.step(4);
        const list = habDebug().creatures;
        for (const c of list) {
            if (c.id === id) {
                habLookAt(c.x, c.y + 0.7, c.z);
                if (c.petNear) {
                    ok = true;
                }
            }
        }
    }
    expect(ok).toBe(true);
    await page.step(2);
}

function heartsOn(): number {
    return document.querySelectorAll(".hab-friend .friend-heart.on").length;
}

export default async function render(page: Page): Promise<void> {
    await waitBoot(page);
    resetProgress();
    resetHabitatSave();
    debugSetBuilt(["trex"]);
    await page.step(30);
    await enterHabitat(page, true);

    // ---- Dino Home meadow: one nest for the one built dino, visible from the path ----
    expect(habDebug().nests).toBe(1);
    // Stand near the path from the spawn so the DINO HOME board faces the camera.
    habSetPlayer(HOME_X - 8.4, HOME_Z + 5.2, 0);
    await page.step(6);
    habLookAt(HOME_X - 0.4, groundH(HOME_X, HOME_Z) + 0.85, HOME_Z - 0.2);
    await page.step(40);
    await page.screenshot({ path: "home_meadow.png" });

    // ---- input hints: desktop starts in keyboard + mouse mode ----
    debugSetInputMode("keyboard");
    await page.step(4);
    expect(document.querySelectorAll(".hud.im-kb").length).toBe(1);
    expect(await visible(page, ".hab-hints")).toBe(true);
    expect(await visible(page, ".hab-pad")).toBe(false);
    await expect(page.locator(".hab-hints")).toContainText("WASD");

    // ---- friendship hearts with the T-Rex: pet (E), Brush button, then gamepad LT brush ----
    await approach(page, TREX_HOME_X, TREX_HOME_Z, "trex");
    expect(habDebug().near).toBe("trex");
    expect(await visible(page, ".hab-friend")).toBe(true);
    // Keyboard + mouse mode keeps only the hint bar: the touch buttons are hidden.
    expect(await visible(page, ".hab-brush")).toBe(false);
    expect(await visible(page, ".hab-pet")).toBe(false);
    expect(await visible(page, ".hab-camera")).toBe(false);
    await expect(page.locator(".hab-hints")).toContainText("Pet");
    await expect(page.locator(".hab-hints")).toContainText("Brush");
    expect(heartsOn()).toBe(0);
    await page.screenshot({ path: "trex_near.png" });

    await page.keyboard.down("KeyE");
    await page.step(3);
    await page.keyboard.up("KeyE");
    await page.step(6);
    expect(habDebug().friends.trex).toBe(1);
    expect(heartsOn()).toBe(1);

    // Brush with the B key (the hint bar lists it).
    await waitPetNear(page, "trex");
    await page.keyboard.down("KeyB");
    await page.step(3);
    await page.keyboard.up("KeyB");
    await page.step(8);
    expect(habDebug().friends.trex).toBe(2);
    expect(heartsOn()).toBe(2);

    // Gamepad left trigger (button 6) brushes too, and switches the HUD to gamepad hints.
    await waitPetNear(page, "trex");
    await page.gamepad.trigger(6, 1);
    await page.step(6);
    await page.gamepad.trigger(6, 0);
    await page.step(4);
    expect(habDebug().friends.trex).toBe(3);
    expect(getHabSave().friends.trex).toBe(3);
    expect(heartsOn()).toBe(3);
    await expect(page.locator(".hab-toast")).toContainText("best friend");
    expect(document.querySelectorAll(".hud.im-pad").length).toBe(1);
    await page.screenshot({ path: "trex_pad_hint.png" });

    // Once the happy hop settles the gamepad hint bar lists the care buttons; touch buttons are hidden.
    await page.step(150);
    expect(await visible(page, ".hab-hints")).toBe(true);
    expect(await visible(page, ".hab-pad")).toBe(false);
    expect(await visible(page, ".hab-brush")).toBe(false);
    expect(await visible(page, ".hab-pet")).toBe(false);
    expect(await visible(page, ".hab-camera")).toBe(false);
    expect(await visible(page, ".hab-home-btn")).toBe(false);
    let padHints = "";
    for (const el of document.querySelectorAll(".hab-hints")) {
        padHints = el.textContent;
    }
    expect(padHints).toContain("Pet");
    expect(padHints).toContain("Brush");
    expect(padHints).toContain("Throw");

    // Keyboard activity switches back to keyboard hints (action buttons stay clickable with the mouse).
    await page.keyboard.down("KeyW");
    await page.step(6);
    await page.keyboard.up("KeyW");
    await page.step(6);
    expect(document.querySelectorAll(".hud.im-kb").length).toBe(1);
    await expect(page.locator(".hab-hints")).toContainText("WASD");
    expect(await visible(page, ".hab-brush")).toBe(false);
    expect(await visible(page, ".hab-pad")).toBe(false);

    // Touch selects touch mode: on-screen stick/buttons return and the hint bar disappears.
    await page.touchscreen.tap(640, 210);
    await page.step(8);
    expect(document.querySelectorAll(".hud.im-touch").length).toBe(1);
    expect(await visible(page, ".hab-pad")).toBe(true);
    expect(await visible(page, ".hab-hints")).toBe(false);

    // ---- a second built dino: home gets a second nest; feed + fetch + pet fill its hearts ----
    await page.keyboard.down("Escape");
    await page.step(3);
    await page.keyboard.up("Escape");
    await page.step(40);
    expect(debugState().mode).toBe("pick");
    debugSetBuilt(["trex", "trike"]);
    await page.step(10);

    // Pick up a snack first (nearest food to the Trike's home), then walk over to the Trike.
    let snackAt: { x: number; z: number } | undefined = undefined;
    let snackD = 1e9;
    for (let i = 0; i < 14; i++) {
        const f = foodPos(i);
        if (f === undefined) {
            continue;
        }
        const dx = f.x - TRIKE_HOME_X;
        const dz = f.z - TRIKE_HOME_Z;
        const d = Math.sqrt(dx * dx + dz * dz);
        if (d < snackD) {
            snackD = d;
            snackAt = { x: f.x, z: f.z };
        }
    }
    await enterHabitat(page, false);
    expect(habDebug().nests).toBe(2);
    if (snackAt !== undefined) {
        habSetPlayer(snackAt.x, snackAt.z, 0);
        await page.step(8);
    }
    expect(habDebug().play.snack).not.toBe("");

    await approach(page, TRIKE_HOME_X, TRIKE_HOME_Z, "trike");
    await waitPetNear(page, "trike");
    await page.step(6);
    await expect(page.locator(".hab-hints")).toContainText("Feed");
    await page.keyboard.down("KeyF");
    await page.step(3);
    await page.keyboard.up("KeyF");
    await page.step(10);
    expect(habDebug().friends.trike).toBe(1);
    expect(habDebug().play.snacks).toBe(1);

    // Fetch with the R key: the Trike brings the ball back -> +1 heart.
    await waitPetNear(page, "trike");
    await page.step(6);
    await expect(page.locator(".hab-hints")).toContainText("Throw");
    await page.keyboard.down("KeyR");
    await page.step(3);
    await page.keyboard.up("KeyR");
    await page.step(10);
    let fetched = false;
    for (let i = 0; i < 300 && !fetched; i++) {
        await page.step(3);
        if (playDebug(false).fetchCount >= 1) {
            fetched = true;
        }
    }
    expect(fetched).toBe(true);
    expect(habDebug().friends.trike).toBe(2);

    // Pet once more with the keyboard to fill the third heart.
    await waitPetNear(page, "trike");
    await page.keyboard.down("KeyE");
    await page.step(3);
    await page.keyboard.up("KeyE");
    await page.step(8);
    expect(habDebug().friends.trike).toBe(3);

    // ---- Dino Book: friendship hearts on the page and the Best Friends badge ----
    await page.keyboard.down("Escape");
    await page.step(3);
    await page.keyboard.up("Escape");
    await page.step(40);
    expect(debugState().mode).toBe("pick");
    await page.locator(".btn-album").click({ steps: 6 });
    await page.step(30);
    expect(debugState().mode).toBe("album");
    expect(document.querySelectorAll(".album-badge.got").length).toBe(4);
    await expect(page.locator(".album-badge").nth(6)).toContainText("Best Friends");
    await page.screenshot({ path: "album_best_friends.png" });
    await page.locator(".album-next").click({ steps: 4 });
    await page.step(40);
    await expect(page.locator(".album-name")).toHaveText("T-Rex");
    expect(document.querySelectorAll(".album-friend-hearts .ah.on").length).toBe(3);
    await page.screenshot({ path: "album_trex_hearts.png" });
    await page.locator(".album-close").click({ steps: 6 });
    await page.step(30);

    // ---- saved and still there on the next visit ----
    expect(getHabSave().friends.trex).toBe(3);
    expect(getHabSave().friends.trike).toBe(3);
    await enterHabitat(page, false);
    expect(habDebug().friends.trex).toBe(3);
    expect(habDebug().friends.trike).toBe(3);
    expect(habDebug().nests).toBe(2);
    console.log("HOME OK");
}
