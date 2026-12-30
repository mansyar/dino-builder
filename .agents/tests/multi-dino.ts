// Loops the full build -> celebrate -> take apart flow for every dino on the shelf.
// Run: clay test .agents/tests/multi-dino.ts --size 1280x720 --timeout 600
import "../../main";
import { debugBootReady, debugState, resetProgress } from "../../src/game/game";
import type { DebugPartInfo, DebugScrewInfo } from "../../src/game/game";
import { expect, type Page } from "clay/test";

const SHELF = [
    { name: "Triceratops", id: "trike" },
    { name: "T-Rex", id: "trex" },
    { name: "Brachiosaurus", id: "brachio" },
    { name: "Stegosaurus", id: "steg" },
    { name: "Pterodactyl", id: "ptero" },
    { name: "Sarcosuchus", id: "sarc" },
    { name: "Megalodon", id: "mega" },
    { name: "Ankylosaurus", id: "anky" },
    { name: "Parasaurolophus", id: "para" },
];
const PART_KEYS: string[] = ["Head", "Tail", "LegFL", "LegFR", "LegBL", "LegBR"];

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
    await page.step(28);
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

async function runDino(page: Page, name: string, shot: string): Promise<void> {
    const dev = debugState();
    expect(dev.mode).toBe("pick");
    expect(dev.dino).toBe(shot);
    await page.screenshot({ path: "pick_" + shot + ".png" });

    await page.locator(".btn-play").click({ steps: 6 });
    await page.step(55);
    expect(debugState().mode).toBe("build");
    await page.screenshot({ path: "build_" + shot + ".png" });

    // Body screw first, then all six parts.
    expect(screwInfo("Body").reachable).toBe(true);
    await holdScrew(page, "Body", 72);
    expect(screwInfo("Body").state).toBe("tight");
    for (const key of PART_KEYS) {
        await dragPart(page, key);
    }
    // Let the camera finish easing in to the close build view before sampling screw positions.
    await page.step(70);
    await page.screenshot({ path: "placed_" + shot + ".png" });

    // At least one screw is usually hidden behind the body at yaw 0 - but on some low finned
    // creatures (Megalodon) every fin screw faces the camera, so the dino never needs to turn.
    const hidden = debugState().screws.filter((s) => s.state === "loose" && !s.reachable);
    if (hidden.length > 0) {
        const hideKey = hidden[0]?.key ?? "";
        const before = screwInfo(hideKey).p;
        await holdScrew(page, hideKey, 76);
        expect(screwInfo(hideKey).p).toBe(before);
        expect(screwInfo(hideKey).state).toBe("loose");
        expect(debugState().yaw).toBe(0);
    }

    // Tighten everything that faces the camera.
    for (const key of ["Head", "Tail", "LegFL", "LegFR", "LegBL", "LegBR"]) {
        const s = screwInfo(key);
        if (s.reachable && s.state === "loose") {
            await holdScrew(page, key, 72);
            expect(screwInfo(key).state).toBe("tight");
            if (debugState().screws.filter((q) => q.state === "loose").length > 0) {
                expect(debugState().mode).toBe("build");
            }
        }
    }

    if (debugState().mode === "build") {
        // The dino turns itself around so the last screws come into view.
        await page.step(30);
        expect(debugState().spinning).toBe(true);
        await page.step(100);
        expect(debugState().spinning).toBe(false);
        expect(debugState().yaw).toBeCloseTo(Math.PI, 3);
        await page.screenshot({ path: "turned_" + shot + ".png" });

        // Remaining screws one by one; the last one starts the celebration.
        const rest = debugState().screws.filter((s) => s.state === "loose");
        expect(rest.length).toBeGreaterThan(0);
        for (let i = 0; i < rest.length; i++) {
            const key = rest[i]?.key ?? "";
            const c = screwInfo(key);
            expect(c.reachable).toBe(true);
            await holdScrew(page, key, 72);
            expect(screwInfo(key).state).toBe("tight");
            if (i < rest.length - 1) {
                expect(debugState().mode).toBe("build");
            }
        }
    }
    expect(debugState().mode).toBe("celebrate");
    await page.step(44);
    await page.screenshot({ path: "celebrate_" + shot + ".png" });
    await page.step(260);
    expect(debugState().mode).toBe("built");
    await page.screenshot({ path: "built_" + shot + ".png" });

    // Take apart: unscrew the side that faces the camera, the dino turns, finish the rest.
    await page.locator(".btn-apart").click();
    await page.step(50);
    expect(debugState().mode).toBe("takeapart");
    for (const key of PART_KEYS) {
        if (screwInfo(key).reachable) {
            await holdScrew(page, key, 64);
            expect(screwInfo(key).state).toBe("blocked");
        }
    }
    // If any tight screw is left on the far side, the dino turns around for the second pass.
    const leftTight = debugState().screws.filter((s) => s.key !== "Body" && s.state === "tight");
    console.log("APART1", shot, debugState().screws.map((q) => q.key + "=" + q.state + "/" + String(q.reachable)).join(" "));
    if (leftTight.length > 0) {
        await page.step(130);
        expect(debugState().yaw).toBeCloseTo(Math.PI, 3);
        await page.screenshot({ path: "apart_" + shot + ".png" });
        for (const key of PART_KEYS) {
            if (screwInfo(key).reachable) {
                expect(screwInfo(key).state).toBe("tight");
                await holdScrew(page, key, 64);
                expect(screwInfo(key).state).toBe("blocked");
            }
        }
    }
    await page.step(80);
    console.log("APARTEND", shot, debugState().mode, String(debugState().yaw), debugState().screws.map((q) => q.key + "=" + q.state + "/" + String(q.reachable)).join(" "), debugState().parts.map((q) => q.key + "=" + q.state).join(" "));
    expect(debugState().mode).toBe("build");
    expect(debugState().yaw).toBe(0);
    for (const key of PART_KEYS) {
        expect(partInfo(key).state).toBe("tray");
    }

    await page.locator(".home-btn").click();
    await page.step(50);
    expect(debugState().mode).toBe("pick");
    await expect(page.locator(".btn-play")).toHaveText("BUILD AGAIN!");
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
    await page.step(10);

    for (let i = 0; i < SHELF.length; i++) {
        const name = SHELF[i]?.name ?? "";
        const shot = SHELF[i]?.id ?? "";
        let guard = 0;
        while (debugState().dino !== shot && guard < 6) {
            await page.locator(".arrow-btn.arrow-next").click({ steps: 4 });
            await page.step(40);
            guard += 1;
        }
        expect(debugState().dino).toBe(shot);
        console.log("DINO", shot);
        await expect(page.locator(".dino-name")).toHaveText(name);
        await runDino(page, name, shot);
        const got = await page.locator(".dino-dot.got").count();
        expect(got).toBe(i + 1);
        await expect(page.locator(".slot-count")).toHaveText((i + 1) + " / " + SHELF.length);
    }

    // Back to the first dino with the previous arrow (wraps around).
    await page.locator(".arrow-btn.arrow-next").click({ steps: 4 });
    await page.step(40);
    expect(debugState().dino).toBe("trike");
    await page.screenshot({ path: "pick_shelf_done.png" });
}
