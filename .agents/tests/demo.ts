// Scripted demo playthrough of the multi-dino shelf + the open-world habitat, recorded to a video:
// clay test .agents/tests/demo.ts --size 1280x720 --timeout 480 --capture-video demo.mp4
//
// Story: flip through the whole shelf (T-Rex -> Brachiosaurus -> Stegosaurus -> Pterodactyl ->
// Sarcosuchus -> Megalodon -> Ankylosaurus -> Parasaurolophus) and back to the T-Rex -> pick the
// T-Rex -> tighten its hex-bolt body with the wrench, snap in
// and tighten head, tail, arm and near leg -> snap in the far arm and far leg -> the T-Rex turns
// itself around -> tighten the two far-side pink screws -> celebration and sticker -> "All done!"
// -> flip past Brachio/Stego/Ptero/Sarc to the Megalodon -> build it the same way (its pectoral
// and pelvic fins snap in like legs) -> celebrate -> back on the shelf with two stickers earned.
// -> "Explore!": the two built dinos now live in the open-world habitat. Run toward the forest,
// meet the T-Rex that hides behind the big tree, let it trot up and circle playfully, pet it,
// snap its photo with the on-screen camera and play fetch with the Throw! button -> then to the lake: wade in, swim, dive with the
// on-screen Dive button and meet the Megalodon underwater -> rise, home to the playroom and open
// "My Dino Book" to see the T-Rex page with its polaroid.
import "../../main";
import { debugBootReady, debugState, resetProgress } from "../../src/game/game";
import { habDebug, habSetPlayer, resetHabitatSave } from "../../src/habitat/habitat";
import { debugSetInputMode } from "../../src/game/inputMode";
import { LAKE_X, LAKE_Z } from "../../src/habitat/ground";
import type { Page } from "clay/test";

async function dragPart(page: Page, key: string): Promise<void> {
    const p = debugState().parts.find((q) => q.key === key);
    if (p === undefined) {
        throw new Error("missing part " + key);
    }
    await page.mouse.move(p.x, p.y, { steps: 12, easing: "ease-in-out" });
    await page.step(5);
    await page.mouse.down();
    await page.step(3);
    const mx = p.x + (p.tx - p.x) * 0.42;
    const my = p.y + (p.ty - p.y) * 0.42 - 48;
    await page.mouse.move(mx, my, { steps: 12, easing: "ease-in-out" });
    await page.step(3);
    await page.mouse.move(p.tx, p.ty, { steps: 12, easing: "ease-in-out" });
    await page.step(5);
    await page.mouse.up();
    await page.step(32);
}

async function twist(page: Page, key: string, frames: number): Promise<void> {
    const s = debugState().screws.find((q) => q.key === key);
    if (s === undefined) {
        throw new Error("missing screw " + key);
    }
    await page.mouse.move(s.x, s.y, { steps: 11, easing: "ease-in-out" });
    await page.step(4);
    await page.mouse.down();
    await page.step(frames);
    await page.mouse.up();
    await page.step(12);
}

// One full build: the three shell screws + the near-side pair, snap in the far pair, let the dino
// turn itself around, tighten the last two screws, then let the celebration play out.
async function buildDino(page: Page, nearLegA: string, nearLegB: string, farLegA: string, farLegB: string): Promise<void> {
    await twist(page, "Body", 80);
    await dragPart(page, "Head");
    await twist(page, "Head", 78);
    await dragPart(page, "Tail");
    await twist(page, "Tail", 78);
    await dragPart(page, nearLegA);
    await twist(page, nearLegA, 78);
    await dragPart(page, nearLegB);
    await twist(page, nearLegB, 78);

    // The far-side parts snap in too; their pink screws sit behind the body.
    await dragPart(page, farLegA);
    await dragPart(page, farLegB);

    // If any loose screw is hidden on the far side, the dino turns itself around. Some creatures
    // (the Megalodon shark) have fins that stick out sideways, so every fin screw is reachable
    // right away and no turn is needed.
    const hiddenLoose = debugState().screws.filter((q) => q.state === "loose" && !q.reachable);
    await page.mouse.move(920, 470, { steps: 14, easing: "ease-in-out" });
    if (hiddenLoose.length > 0) {
        await page.step(150);
    } else {
        await page.step(16);
    }

    // The last pink screws (now facing us): tighten them.
    await twist(page, farLegA, 78);
    await twist(page, farLegB, 78);

    // Celebration, then the finished dino with its sticker.
    await page.mouse.move(900, 560, { steps: 14, easing: "ease-in-out" });
    await page.step(340);
    await page.mouse.move(640, 650, { steps: 14, easing: "ease-in-out" });
    await page.step(60);
}

async function shelfNext(page: Page, wait: number): Promise<void> {
    await page.locator(".arrow-btn.arrow-next").click({ steps: 16, easing: "ease-in-out" });
    await page.step(wait);
}

async function shelfPrev(page: Page, wait: number): Promise<void> {
    await page.locator(".arrow-btn.arrow-prev").click({ steps: 16, easing: "ease-in-out" });
    await page.step(wait);
}

// ---- habitat helpers -------------------------------------------------------------------------

let lookSlope = 0;

async function dragLook(page: Page, dx: number, dy: number): Promise<void> {
    await page.mouse.move(640, 340, { steps: 6, easing: "ease-in-out" });
    await page.mouse.down();
    await page.mouse.move(640 + dx, 340 + dy, { steps: 14, easing: "ease-in-out" });
    await page.mouse.up();
    await page.step(8);
}

// Drags the mouse sideways in small strokes until the view faces (tx, tz).
async function turnTo(page: Page, tx: number, tz: number): Promise<void> {
    for (let i = 0; i < 9; i++) {
        const h = habDebug();
        const want = Math.atan2(-(tz - h.z), tx - h.x);
        let delta = want - h.yaw;
        while (delta > Math.PI) {
            delta -= Math.PI * 2;
        }
        while (delta < -Math.PI) {
            delta += Math.PI * 2;
        }
        if (Math.abs(delta) < 0.1) {
            break;
        }
        if (lookSlope === 0) {
            const y0 = habDebug().yaw;
            await dragLook(page, 22, 0);
            const dYaw = habDebug().yaw - y0;
            lookSlope = Math.abs(dYaw) > 0.01 ? dYaw / 22 : 0.0042;
            await dragLook(page, -22, 0);
            continue;
        }
        let dx = delta / lookSlope;
        if (dx > 240) {
            dx = 240;
        }
        if (dx < -240) {
            dx = -240;
        }
        await dragLook(page, dx, 0);
    }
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
    resetHabitatSave();
    await page.mouse.move(560, 470, { steps: 1 });
    await page.step(60);

    // Shelf tour: Triceratops -> T-Rex -> Brachiosaurus -> Stegosaurus -> Pterodactyl ->
    // Sarcosuchus -> Megalodon -> Ankylosaurus -> Parasaurolophus, then step back to the T-Rex.
    await shelfNext(page, 46);
    await shelfNext(page, 46);
    await shelfNext(page, 54);
    await shelfNext(page, 54);
    await shelfNext(page, 56);
    await shelfNext(page, 60);
    await shelfNext(page, 62);
    await shelfNext(page, 62);
    await shelfPrev(page, 34);
    await shelfPrev(page, 34);
    await shelfPrev(page, 34);
    await shelfPrev(page, 36);
    await shelfPrev(page, 36);
    await shelfPrev(page, 36);
    await shelfPrev(page, 52);

    // ---- T-Rex ----
    await page.locator(".btn-play").click({ steps: 22, easing: "ease-in-out" });
    await page.step(58);
    await buildDino(page, "LegFL", "LegBL", "LegFR", "LegBR");
    await page.locator(".btn-done").click({ steps: 18, easing: "ease-in-out" });
    await page.step(56);

    // ---- Flip past the Brachiosaurus, Stegosaurus, Pterodactyl and Sarcosuchus to the Megalodon ----
    await shelfNext(page, 44);
    await shelfNext(page, 44);
    await shelfNext(page, 48);
    await shelfNext(page, 48);
    await shelfNext(page, 60);

    // ---- Megalodon (pectoral fins LegFL/LegFR, pelvic fins LegBL/LegBR) ----
    await page.locator(".btn-play").click({ steps: 22, easing: "ease-in-out" });
    await page.step(58);
    await buildDino(page, "LegFL", "LegBL", "LegFR", "LegBR");

    // Back to the shelf: two of seven stickers earned.
    await page.locator(".btn-done").click({ steps: 18, easing: "ease-in-out" });
    await page.step(70);
    await page.mouse.move(640, 660, { steps: 12, easing: "ease-in-out" });
    await page.step(40);

    // ---- Habitat: the two built dinos live in the open world ----
    await page.locator(".btn-habitat").click({ steps: 18, easing: "ease-in-out" });
    await page.step(90);

    // Look around the meadow.
    await dragLook(page, 70, 0);
    await page.step(40);
    await dragLook(page, -140, 0);
    await page.step(40);
    await dragLook(page, 70, 0);
    await page.step(30);

    // Run toward the forest where the T-Rex hides behind the big tree.
    const first = habDebug().creatures[0];
    if (first === undefined) {
        throw new Error("expected the built T-Rex in the habitat");
    }
    await turnTo(page, first.x, first.z);
    await page.keyboard.down("ShiftLeft");
    await page.keyboard.down("KeyW");
    let noticed = false;
    for (let i = 0; i < 46 && !noticed; i++) {
        await page.step(8);
        const c = habDebug().creatures[0];
        if (c !== undefined && (c.state === "notice" || c.state === "follow")) {
            noticed = true;
        }
    }
    // Ease off once the T-Rex has spotted us; let it trot up.
    for (let i = 0; i < 12; i++) {
        await page.step(6);
        const c = habDebug().creatures[0];
        if (c !== undefined && c.dist < 9.5) {
            break;
        }
    }
    await page.keyboard.up("KeyW");
    await page.keyboard.up("ShiftLeft");
    await page.step(50);

    // Follow the playfully circling T-Rex with the camera as it comes in.
    for (let i = 0; i < 12; i++) {
        await page.step(14);
        const c = habDebug().creatures[0];
        if (c !== undefined) {
            await turnTo(page, c.x, c.z);
        }
        const now = habDebug().creatures[0];
        if (now !== undefined && now.petNear && i >= 8) {
            break;
        }
    }
    await page.step(30);
    const nearTrex = habDebug().creatures[0];
    if (nearTrex !== undefined) {
        await turnTo(page, nearTrex.x, nearTrex.z);
    }
    await page.step(16);

    // Pet the T-Rex: hearts and a happy hop.
    debugSetInputMode("touch");
    await page.step(3);
    await page.locator(".hab-pet").click({ steps: 12, easing: "ease-in-out" });
    await page.step(120);

    // Snap a photo of the T-Rex with the camera button (top-right).
    const photoTrex = habDebug().creatures[0];
    if (photoTrex !== undefined) {
        await turnTo(page, photoTrex.x, photoTrex.z);
        await page.step(10);
        debugSetInputMode("touch");
    await page.step(3);
    await page.locator(".hab-camera").click({ steps: 10, easing: "ease-in-out" });
        await page.step(44);
    }

    // ---- Play pack: throw the ball (Throw! button) and watch the T-Rex bring it back ----
    const fetchBefore = habDebug().play.fetchCount;
    for (let i = 0; i < 20; i++) {
        await page.step(6);
        const playBox = await page.locator(".hab-play").boundingBox();
        if (playBox !== null && playBox !== undefined) {
            break;
        }
        const c = habDebug().creatures[0];
        if (c !== undefined) {
            await turnTo(page, c.x, c.z);
        }
    }
    await page.locator(".hab-play").click({ steps: 14, easing: "ease-in-out" });
    await page.step(20);
    for (let i = 0; i < 110; i++) {
        await page.step(6);
        const pl = habDebug().play;
        if (pl.fetchCount > fetchBefore && pl.ball === "held") {
            break;
        }
        if (i % 3 === 0) {
            let eyesOn = pl.fetching === "" ? "trex" : pl.fetching;
            const list = habDebug().creatures;
            for (const c of list) {
                if (c.id === eyesOn) {
                    await turnTo(page, c.x, c.z);
                }
            }
        }
    }
    await page.step(50);

    // ---- Lake: wade in, swim, dive with the on-screen button and meet the Megalodon ----
    habSetPlayer(-0.6, 0.6, 2.3);
    await page.step(60);
    await turnTo(page, LAKE_X, LAKE_Z);
    await page.step(20);
    await page.keyboard.down("KeyW");
    for (let i = 0; i < 60; i++) {
        await page.step(6);
        if (habDebug().swimming) {
            break;
        }
    }
    await page.step(30);
    await page.keyboard.up("KeyW");
    await page.step(50);

    // Dive with the on-screen Dive button (touch controls shown for the dive).
    debugSetInputMode("touch");
    await page.step(4);
    const diveBox = await page.locator(".hab-down").boundingBox();
    if (!diveBox) {
        throw new Error("dive button not visible while swimming");
    }
    const dx = diveBox.x + diveBox.width * 0.5;
    const dy = diveBox.y + diveBox.height * 0.5;
    await page.mouse.move(dx, dy, { steps: 12, easing: "ease-in-out" });
    await page.mouse.down();
    await page.step(120);
    await page.mouse.up();
    await page.step(30);

    // Find the Megalodon circling nearby and turn to face it.
    for (let i = 0; i < 8; i++) {
        await page.step(16);
        const list = habDebug().creatures;
        let shark = list[0];
        for (const c of list) {
            if (c.id === "mega") {
                shark = c;
            }
        }
        if (shark !== undefined) {
            await turnTo(page, shark.x, shark.z);
        }
    }
    await page.step(40);
    await page.screenshot({ path: "habitat_underwater.png" });

    // Rise back to the surface.
    await page.keyboard.down("Space");
    await page.step(130);
    await page.keyboard.up("Space");
    await page.step(40);

    // Home to the playroom (touch controls again after the Space key rise switched to keyboard hints).
    debugSetInputMode("touch");
    await page.step(4);
    await page.locator(".hab-home-btn").click({ steps: 14, easing: "ease-in-out" });
    await page.step(80);
    await page.mouse.move(640, 660, { steps: 12, easing: "ease-in-out" });
    await page.step(30);

    // Open "My Dino Book" (starts on the Megalodon page) and flip back to the T-Rex page with its polaroid photo.
    await page.locator(".btn-album").click({ steps: 16, easing: "ease-in-out" });
    await page.step(50);
    for (let i = 0; i < 5; i++) {
        await page.locator(".album-prev").click({ steps: 12, easing: "ease-in-out" });
        await page.step(14);
    }
    await page.step(90);
    await page.screenshot({ path: "album_trex_page.png" });
    await page.locator(".album-close").click({ steps: 14, easing: "ease-in-out" });
    await page.step(50);
    await page.mouse.move(640, 660, { steps: 12, easing: "ease-in-out" });
    await page.step(30);
}
