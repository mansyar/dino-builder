import { expect, type Page } from "clay/test";
import { renderer } from "clay";
import "../../main";
import { debugBootReady, debugSetBuilt, debugState, resetProgress } from "../../src/game/game";
import { habDebug, habLookAt, habSetPlayer, resetHabitatSave } from "../../src/habitat/habitat";
import { colliders, SPAWN_X, SPAWN_Z, TREX_HOME_X, TREX_HOME_Z, WATER_Y } from "../../src/habitat/ground";
import { debugSetInputMode } from "../../src/game/inputMode";

const ALL: ("trike" | "trex" | "brachio" | "steg" | "ptero" | "sarc" | "mega" | "anky" | "para")[] = ["trex", "trike", "steg", "brachio", "ptero", "sarc", "mega", "anky", "para"];

function dist2d(ax: number, az: number, bx: number, bz: number): number {
    const dx = ax - bx;
    const dz = az - bz;
    return Math.sqrt(dx * dx + dz * dz);
}

async function holdAt(page: Page, x: number, y: number, frames: number): Promise<void> {
    await page.mouse.move(x, y, { steps: 2 });
    await page.mouse.down();
    await page.step(frames);
    await page.mouse.up();
    await page.step(4);
}

async function centerOf(page: Page, selector: string): Promise<{ x: number; y: number }> {
    const bb = await page.locator(selector).boundingBox();
    if (!bb) {
        throw new Error("missing box for " + selector);
    }
    return { x: bb.x + bb.width * 0.5, y: bb.y + bb.height * 0.5 };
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
    await page.step(16);

    // Explore is only offered once at least one dino has been built.
    await expect(page.locator(".btn-habitat")).toBeHidden();
    debugSetBuilt(["trex"]);
    await page.step(8);
    await expect(page.locator(".btn-habitat")).toBeVisible();

    // ---------- enter: only the built dino lives in the habitat ----------
    await page.locator(".btn-habitat").click({ steps: 4 });
    for (let i = 0; i < 200 && debugState().mode !== "habitat"; i++) {
        await page.step(4);
    }
    await page.step(8);
    expect(debugState().mode).toBe("habitat");
    let h = habDebug();
    expect(h.active).toBeTruthy();
    expect(h.creatures.length).toBe(1);
    expect(h.creatures[0].id).toBe("trex");
    expect(h.creatures[0].found).toBeFalsy();
    expect(h.found.length).toBe(0);
    await expect(page.locator(".hab-found-text")).toHaveText("0 / 1");
    await page.screenshot({ path: "spawn.png" });

    // ---------- on-screen WALK hold moves the player (touch control type active) ----------
    debugSetInputMode("touch");
    await page.step(4);
    const walk = await centerOf(page, ".hab-walk");
    await holdAt(page, walk.x, walk.y, 45);
    h = habDebug();
    expect(dist2d(h.x, h.z, SPAWN_X, SPAWN_Z)).toBeGreaterThan(1.2);

    // ---------- on-screen virtual thumbstick (push right to turn, push up to walk) ----------
    const yawA = h.yaw;
    const stick = await centerOf(page, ".hab-stick");
    await page.mouse.move(stick.x, stick.y, { steps: 2 });
    await page.mouse.down();
    await page.mouse.move(stick.x + 48, stick.y, { steps: 4 });
    await page.step(16);
    await page.mouse.up();
    await page.step(4);
    expect(Math.abs(habDebug().yaw - yawA)).toBeGreaterThan(0.35);

    // ---------- keyboard: walk, turn, jump ----------
    debugSetInputMode("keyboard");
    await page.step(4);
    const k0 = habDebug();
    await page.keyboard.down("KeyW");
    await page.step(40);
    await page.keyboard.up("KeyW");
    await page.step(4);
    const k1 = habDebug();
    expect(dist2d(k1.x, k1.z, k0.x, k0.z)).toBeGreaterThan(1.4);
    await page.keyboard.down("KeyD");
    await page.step(18);
    await page.keyboard.up("KeyD");
    await page.step(2);
    expect(Math.abs(habDebug().yaw - k1.yaw)).toBeGreaterThan(0.4);
    await page.keyboard.down("Space");
    await page.step(8);
    expect(habDebug().jumpY).toBeGreaterThan(0.08);
    await page.keyboard.up("Space");
    await page.step(60);
    expect(habDebug().grounded).toBeTruthy();

    // ---------- drag to look ----------
    const yawBefore = habDebug().yaw;
    await page.mouse.move(640, 300);
    await page.mouse.down();
    await page.mouse.move(780, 322, { steps: 10 });
    await page.mouse.up();
    await page.step(4);
    expect(Math.abs(habDebug().yaw - yawBefore)).toBeGreaterThan(0.3);

    // ---------- discover T-Rex: hide -> notice -> follow -> pet ----------
    habSetPlayer(TREX_HOME_X - 5.6, TREX_HOME_Z + 5.6, 0.6);
    habLookAt(TREX_HOME_X, 1.6, TREX_HOME_Z);
    await page.step(10);
    h = habDebug();
    expect(h.creatures[0].state).toBe("notice");
    await page.step(84);
    expect(habDebug().creatures[0].state).toBe("follow");
    expect(habDebug().found).toContain("trex");
    await expect(page.locator(".hab-found-text")).toHaveText("1 / 1");

    let minDist = 999;
    let near = false;
    for (let i = 0; i < 26; i++) {
        await page.step(12);
        const c = habDebug().creatures[0];
        if (c.dist < minDist) {
            minDist = c.dist;
        }
        if (c.petNear) {
            near = true;
        }
        const dx = TREX_HOME_X - habDebug().x;
        const dz = TREX_HOME_Z - habDebug().z;
        habLookAt(c.x, 1.5, c.z);
        void dx;
        void dz;
    }
    expect(near).toBeTruthy();
    expect(minDist).toBeGreaterThan(3.5);
    expect(minDist).toBeLessThan(7.0);
    await page.screenshot({ path: "trex_follow.png" });

    debugSetInputMode("touch");
    await page.step(4);
    await holdAt(page, (await centerOf(page, ".hab-pet")).x, (await centerOf(page, ".hab-pet")).y, 3);
    expect(habDebug().creatures[0].state).toBe("happy");
    await page.screenshot({ path: "trex_happy.png" });
    await page.step(120);
    expect(["follow", "notice"]).toContain(habDebug().creatures[0].state);

    // ---------- leave: playroom is restored and resources are flat ----------
    await page.locator(".hab-home-btn").click({ steps: 3 });
    await page.step(30);
    expect(debugState().mode).toBe("pick");
    expect(habDebug().active).toBeFalsy();
    // The habitat scenery is built once on the first visit (spread over frames to stay mobile-friendly);
    // after that first visit every further enter/exit round trip must leave the resource count unchanged.
    const resources = renderer.info.native.resources;

    // ---------- round trips + saved discoveries ----------
    await page.locator(".btn-habitat").click({ steps: 3 });
    await page.step(24);
    expect(debugState().mode).toBe("habitat");
    expect(habDebug().found).toContain("trex");
    expect(habDebug().creatures[0].found).toBeTruthy();
    await page.locator(".hab-home-btn").click({ steps: 3 });
    await page.step(24);
    expect(debugState().mode).toBe("pick");
    await page.locator(".btn-habitat").click({ steps: 3 });
    await page.step(24);
    await page.locator(".hab-home-btn").click({ steps: 3 });
    await page.step(24);
    expect(debugState().mode).toBe("pick");
    expect(renderer.info.native.resources).toBe(resources);

    // ---------- all nine creatures when everything is built ----------
    debugSetBuilt(ALL);
    await page.step(8);
    await page.locator(".btn-habitat").click({ steps: 3 });
    // Built dinos whose models were not loaded yet load behind the loading card first, then the
    // creatures wake up one per frame.
    for (let i = 0; i < 240 && habDebug().creatures.length < 9; i++) {
        await page.step(2);
    }
    await page.step(10);
    h = habDebug();
    expect(h.creatures.length).toBe(9);
    // Loading the six newly built dinos' models added their resources once; from here on,
    // entering and leaving the valley must not grow the resource count any further.
    const resourcesAll = renderer.info.native.resources;

    // ---------- water: swim, dive with the on-screen button, rise, walk ----------
    habSetPlayer(-14, -13, 2.1);
    await page.step(16);
    debugSetInputMode("touch");
    await page.step(4);
    h = habDebug();
    expect(h.swimming).toBeTruthy();
    expect(h.underwater).toBeFalsy();
    await expect(page.locator(".hab-down")).toBeVisible();
    await page.screenshot({ path: "swim.png" });

    const dive = await centerOf(page, ".hab-down");
    await holdAt(page, dive.x, dive.y, 75);
    h = habDebug();
    expect(h.underwater).toBeTruthy();
    expect(h.y).toBeLessThan(WATER_Y - 0.2);
    expect(document.querySelectorAll(".hud.underwater").length).toBe(1);
    await page.screenshot({ path: "under.png" });

    await page.keyboard.down("Space");
    await page.step(95);
    await page.keyboard.up("Space");
    await page.step(10);
    h = habDebug();
    expect(h.underwater).toBeFalsy();
    expect(h.swimming).toBeTruthy();

    const sw0 = habDebug();
    await page.keyboard.down("KeyW");
    await page.step(36);
    await page.keyboard.up("KeyW");
    await page.step(4);
    expect(dist2d(habDebug().x, habDebug().z, sw0.x, sw0.z)).toBeGreaterThan(1.0);

    // Back on land the swim-only button disappears again.
    habSetPlayer(SPAWN_X, SPAWN_Z, 1.22);
    await page.step(24);
    h = habDebug();
    expect(h.swimming).toBeFalsy();
    expect(h.underwater).toBeFalsy();
    await expect(page.locator(".hab-down")).toBeHidden();

    // ---------- valley rim clamp ----------
    habSetPlayer(0, 60, -Math.PI * 0.5);
    await page.keyboard.down("KeyW");
    await page.step(160);
    await page.keyboard.up("KeyW");
    await page.step(4);
    h = habDebug();
    const edge = Math.sqrt(h.x * h.x + h.z * h.z);
    expect(edge).toBeLessThan(64.6);
    expect(edge).toBeGreaterThan(62.5);

    // ---------- tree trunk collision (the big tree the T-Rex hides behind) ----------
    let tree = colliders[0] ?? { x: 0, z: 0, r: 1 };
    for (const c of colliders) {
        if (Math.abs(c.x - 19.5) < 0.2 && Math.abs(c.z + 6) < 0.2) {
            tree = c;
        }
    }
    habSetPlayer(tree.x + tree.r + 2.8, tree.z, Math.PI);
    await page.keyboard.down("KeyW");
    await page.step(120);
    await page.keyboard.up("KeyW");
    await page.step(4);
    h = habDebug();
    expect(dist2d(h.x, h.z, tree.x, tree.z)).toBeGreaterThan(tree.r + 0.25);
    await page.screenshot({ path: "after_walk.png" });

    debugSetInputMode("touch");
    await page.step(4);
    await page.locator(".hab-home-btn").click({ steps: 3 });
    await page.step(30);
    expect(debugState().mode).toBe("pick");
    expect(renderer.info.native.resources).toBe(resourcesAll);
    console.log("HABITAT OK", h.found.length, JSON.stringify(h.found));
}
