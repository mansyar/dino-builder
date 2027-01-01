// Dino Book (album) + habitat photo / friend / diver badges.
import "../../main";
import { expect, type Page } from "clay/test";
import { debugBootReady, debugSetBuilt, debugState, resetProgress } from "../../src/game/game";
import { habDebug, habLookAt, habSetPlayer, resetHabitatSave } from "../../src/habitat/habitat";
import { debugSetInputMode } from "../../src/game/inputMode";
import { TREX_HOME_X, TREX_HOME_Z } from "../../src/habitat/ground";
import { petCreature } from "../../src/habitat/creatures";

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
    debugSetBuilt(["trex", "mega"]);
    await page.step(30);
    await page.screenshot({ path: "pick.png" });

    // ---- open the Dino Book from the picker ----
    expect(page.locator(".btn-album")).toBeVisible();
    await page.locator(".btn-album").click({ steps: 4 });
    await page.step(10);
    expect(debugState().mode).toBe("album");
    // First page = the dino currently on the shelf (Triceratops, not built yet).
    await expect(page.locator(".album-name")).toHaveText("Triceratops");
    await expect(page.locator(".album-star-text")).toHaveText("Build me!");
    await expect(page.locator(".album-art.locked")).toHaveCount(1);
    await expect(page.locator(".album-count")).toHaveText("2 / 9");
    await page.screenshot({ path: "album_locked.png" });

    // Next page = T-Rex (built).
    await page.locator(".album-next").click({ steps: 3 });
    await page.step(8);
    await expect(page.locator(".album-name")).toHaveText("T-Rex");
    await expect(page.locator(".album-star-text")).toHaveText("Sticker earned!");
    await expect(page.locator(".album-home-text")).toHaveText("Lives in Forest Glade");
    await expect(page.locator(".album-art.locked")).toHaveCount(0);
    await expect(page.locator(".polaroid.empty")).toHaveCount(1);
    await expect(page.locator(".album-badge.got")).toHaveCount(1);
    await page.screenshot({ path: "album_trex.png" });

    // Flip forward to Megalodon (index 6) then once more to wrap to Triceratops.
    await page.locator(".album-next").click({ steps: 2 });
    await page.step(6);
    await expect(page.locator(".album-name")).toHaveText("Brachiosaurus");
    await page.locator(".album-next").click({ steps: 2 });
    await page.step(6);
    await expect(page.locator(".album-name")).toHaveText("Stegosaurus");
    await page.locator(".album-next").click({ steps: 2 });
    await page.step(6);
    await expect(page.locator(".album-name")).toHaveText("Pterodactyl");
    await page.locator(".album-next").click({ steps: 2 });
    await page.step(6);
    await expect(page.locator(".album-name")).toHaveText("Sarcosuchus");
    await page.locator(".album-next").click({ steps: 2 });
    await page.step(6);
    await expect(page.locator(".album-name")).toHaveText("Megalodon");
    await expect(page.locator(".album-home-text")).toHaveText("Lives in Deep Lake");
    await page.locator(".album-next").click({ steps: 2 });
    await page.step(6);
    await expect(page.locator(".album-name")).toHaveText("Ankylosaurus");
    await expect(page.locator(".album-home-text")).toHaveText("Waiting for you in the habitat");
    await page.locator(".album-next").click({ steps: 2 });
    await page.step(6);
    await expect(page.locator(".album-name")).toHaveText("Parasaurolophus");
    await page.locator(".album-next").click({ steps: 2 });
    await page.step(6);
    await expect(page.locator(".album-name")).toHaveText("Triceratops");
    await page.locator(".album-prev").click({ steps: 2 });
    await page.step(6);
    await expect(page.locator(".album-name")).toHaveText("Parasaurolophus");

    // Close the book.
    await page.locator(".album-close").click({ steps: 2 });
    await page.step(30);
    expect(debugState().mode).toBe("pick");
    console.log("ALBUM flip+close OK");

    // ---- habitat: photo mode ----
    await page.locator(".btn-habitat").click({ steps: 4 });
    for (let i = 0; i < 200 && debugState().mode !== "habitat"; i++) {
        await page.step(4);
    }
    await page.step(12);
    debugSetInputMode("touch");
    await page.step(4);
    expect(habDebug().active).toBe(true);
    expect(page.locator(".hab-camera")).toBeVisible();

    // Look at the T-Rex and snap a photo with the on-screen shutter.
    habSetPlayer(TREX_HOME_X - 7, TREX_HOME_Z + 7, 0.6);
    await page.step(4);
    const found = habDebug().creatures;
    let tx = TREX_HOME_X;
    let ty = 1.2;
    let tz = TREX_HOME_Z;
    for (const c of found) {
        if (c.id === "trex") {
            tx = c.x;
            ty = c.y + 0.45;
            tz = c.z;
        }
    }
    habLookAt(tx, ty, tz);
    await page.step(3);
    await page.locator(".hab-camera").click({ steps: 3 });
    await page.step(12);
    let hd = habDebug();
    expect(hd.photos).toBe(1);
    await expect(page.locator(".hab-toast")).toContainText("photo!");
    console.log("PHOTO 1 ok");
    await page.screenshot({ path: "photo_taken.png" });

    // Look at open sky (away from every dino): no photo is taken.
    habSetPlayer(2, 18, -0.4);
    habLookAt(2 - 30, 40, 18 + 20);
    await page.step(3);
    await page.locator(".hab-camera").click({ steps: 3 });
    await page.step(12);
    hd = habDebug();
    expect(hd.photos).toBe(1);
    await expect(page.locator(".hab-toast")).toHaveText("Look at a dino!");
    console.log("PHOTO 2 none OK");

    // ---- friend + diver ----
    habSetPlayer(TREX_HOME_X - 5.6, TREX_HOME_Z + 5.6, 0.6);
    await page.step(4);
    let near = false;
    for (let i = 0; i < 420 && !near; i++) {
        await page.step(2);
        for (const c of habDebug().creatures) {
            if (c.id === "trex" && c.petNear) {
                near = true;
            }
        }
    }
    expect(near).toBe(true);
    const petOk = petCreature();
    expect(petOk).toBe("trex");
    await page.step(20);
    expect(habDebug().pets).toContain("trex");
    await page.screenshot({ path: "pet_trex.png" });

    habSetPlayer(-14, -13, 2.1);
    await page.step(30);
    expect(habDebug().swimming).toBe(true);
    await page.keyboard.down("KeyC");
    await page.step(80);
    await page.keyboard.up("KeyC");
    await page.step(10);
    expect(habDebug().underwater).toBe(true);

    // Back home and into the book again (touch controls after the C key dive).
    debugSetInputMode("touch");
    await page.step(4);
    await page.locator(".hab-home-btn").click({ steps: 4 });
    await page.step(40);
    expect(debugState().mode).toBe("pick");
    await page.locator(".btn-album").click({ steps: 4 });
    await page.step(8);
    await page.locator(".album-next").click({ steps: 2 });
    await page.step(10);
    await expect(page.locator(".album-name")).toHaveText("T-Rex");
    await expect(page.locator(".polaroid.empty")).toHaveCount(0);
    await expect(page.locator(".polaroid")).toHaveCount(1);
    await expect(page.locator(".album-chip.on")).toHaveCount(3);
    // first, spotter, friend, photo, diver are earned (sky + all are not).
    await expect(page.locator(".album-badge.got")).toHaveCount(5);
    // The photo was taken from the sunny meadow near the forest edge.
    await expect(page.locator(".polaroid-cap")).toHaveText("Sunny Meadow");
    console.log("POLAROID place ok");
    await page.screenshot({ path: "album_trex_done.png" });
    await page.locator(".album-close").click({ steps: 2 });
    await page.step(20);

    resetHabitatSave();
    const after = habDebug();
    expect(after.photos).toBe(0);
    expect(after.found.length).toBe(0);
    expect(after.pets.length).toBe(0);
    console.log("ALBUM OK");
}
