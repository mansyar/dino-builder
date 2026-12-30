// Gamepad controls in the Explorer session (habitat): sticks, D-pad, buttons, triggers, Start.
import { expect, type Page } from "clay/test";
import "../../main";
import { debugBootReady, debugSetBuilt, debugState, resetProgress } from "../../src/game/game";
import { habDebug, habLookAt, habSetPlayer, resetHabitatSave } from "../../src/habitat/habitat";
import { TREX_HOME_X, TREX_HOME_Z, WATER_Y } from "../../src/habitat/ground";

function dist2d(ax: number, az: number, bx: number, bz: number): number {
    const dx = ax - bx;
    const dz = az - bz;
    return Math.sqrt(dx * dx + dz * dz);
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
    debugSetBuilt(["trex", "mega"]);
    await page.step(8);
    await page.locator(".btn-habitat").click({ steps: 4 });
    for (let i = 0; i < 200 && debugState().mode !== "habitat"; i++) {
        await page.step(4);
    }
    await page.step(8);
    expect(debugState().mode).toBe("habitat");

    // ---------- left stick: push up walks forward ----------
    const h0 = habDebug();
    await page.gamepad.axis(1, -1);
    await page.step(34);
    await page.gamepad.axis(1, 0);
    await page.step(6);
    const h1 = habDebug();
    expect(dist2d(h1.x, h1.z, h0.x, h0.z)).toBeGreaterThan(0.9);
    console.log("PAD walk", dist2d(h1.x, h1.z, h0.x, h0.z));

    // ---------- left stick: push right turns right (yaw decreases) ----------
    await page.gamepad.axis(0, 1);
    await page.step(22);
    await page.gamepad.axis(0, 0);
    await page.step(4);
    const h2 = habDebug();
    expect(h2.yaw).toBeLessThan(h1.yaw - 0.35);
    console.log("PAD turn", h2.yaw - h1.yaw);

    // ---------- D-pad: up walks, right turns ----------
    await page.gamepad.down(12);
    await page.step(24);
    await page.gamepad.up(12);
    await page.step(6);
    const h3 = habDebug();
    expect(dist2d(h3.x, h3.z, h2.x, h2.z)).toBeGreaterThan(0.5);
    await page.gamepad.down(15);
    await page.step(16);
    await page.gamepad.up(15);
    await page.step(4);
    expect(habDebug().yaw).toBeLessThan(h3.yaw - 0.25);
    console.log("PAD dpad ok");

    // ---------- A: jump on land ----------
    await page.gamepad.down(0);
    await page.step(9);
    expect(habDebug().jumpY).toBeGreaterThan(0.08);
    await page.gamepad.up(0);
    await page.step(64);
    expect(habDebug().grounded).toBeTruthy();
    console.log("PAD jump ok");

    // ---------- right stick: free look (yaw + pitch) ----------
    const l0 = habDebug();
    await page.gamepad.axis(2, 1);
    await page.step(14);
    await page.gamepad.axis(2, 0);
    await page.step(2);
    const l1 = habDebug();
    expect(l1.yaw).toBeLessThan(l0.yaw - 0.25);
    await page.gamepad.axis(3, -1);
    await page.step(10);
    await page.gamepad.axis(3, 0);
    await page.step(2);
    const l2 = habDebug();
    expect(l2.pitch).toBeGreaterThan(l1.pitch + 0.08);
    console.log("PAD look", l2.yaw - l0.yaw, l2.pitch - l1.pitch);

    // ---------- right trigger: run while holding the stick forward ----------
    habSetPlayer(2, 18, 1.22);
    await page.step(6);
    const r0 = habDebug();
    await page.gamepad.trigger(7, 1);
    await page.gamepad.axis(1, -1);
    await page.step(30);
    await page.gamepad.axis(1, 0);
    await page.gamepad.trigger(7, 0);
    await page.step(6);
    const r1 = habDebug();
    const ran = dist2d(r1.x, r1.z, r0.x, r0.z);
    expect(ran).toBeGreaterThan(2.1);
    console.log("PAD run", ran);

    // ---------- find the T-Rex, take a photo (Y) and pet it (X) ----------
    resetHabitatSave();
    habSetPlayer(TREX_HOME_X - 5.6, TREX_HOME_Z + 5.6, 0.6);
    habLookAt(TREX_HOME_X, 1.6, TREX_HOME_Z);
    await page.step(10);
    expect(habDebug().creatures[0].state).toBe("notice");
    await page.step(84);
    expect(habDebug().creatures[0].state).toBe("follow");
    expect(habDebug().found).toContain("trex");
    let petNear = false;
    let guard = 0;
    while (!petNear && guard < 40) {
        await page.step(10);
        const c = habDebug().creatures[0];
        habLookAt(c.x, c.y + 0.5, c.z);
        if (c.petNear) {
            petNear = true;
        }
        guard++;
    }
    expect(petNear).toBeTruthy();
    await page.gamepad.press(3);
    await page.step(6);
    expect(habDebug().photos).toBe(1);
    console.log("PAD photo ok");
    await page.gamepad.press(2);
    await page.step(6);
    expect(habDebug().pets).toContain("trex");
    expect(habDebug().creatures[0].state).toBe("happy");
    await page.screenshot({ path: "pad_pet.png" });
    console.log("PAD pet ok");

    // ---------- swim: B dives, A rises ----------
    habSetPlayer(-14, -13, 2.1);
    await page.step(30);
    expect(habDebug().swimming).toBeTruthy();
    await page.gamepad.down(1);
    await page.step(80);
    await page.gamepad.up(1);
    await page.step(4);
    let hs = habDebug();
    expect(hs.underwater).toBeTruthy();
    expect(hs.y).toBeLessThan(WATER_Y - 0.2);
    console.log("PAD dive", hs.y);
    await page.gamepad.down(0);
    await page.step(140);
    await page.gamepad.up(0);
    await page.step(4);
    hs = habDebug();
    expect(hs.underwater).toBeFalsy();
    expect(hs.swimming).toBeTruthy();
    console.log("PAD rise", hs.y);

    // ---------- Start returns to the playroom ----------
    await page.gamepad.press(9);
    await page.step(30);
    expect(debugState().mode).toBe("pick");
    expect(habDebug().active).toBeFalsy();
    console.log("GAMEPAD OK");
}
