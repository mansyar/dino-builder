// Open-world habitat: first-person exploration (walk, jump, swim, dive), living built dinos and HUD.
import { input, renderer, scene } from "clay";
import { Color, Fog, PerspectiveCamera, Vector3 } from "three";
import { habAmbience, habSfx, habUiSfx } from "./habAudio";
import {
    MAX_FRIEND_POINTS,
    addFound,
    addFriendPoint,
    addPetFriend,
    addPhoto,
    friendPoints,
    getHabSave,
    markDived,
    resetHabData,
} from "./habSave";
import {
    anyPetAvailable,
    brushCreature,
    clearCreatures,
    creatureBrushHandler,
    creatureEvents,
    creatureFeedHandler,
    creaturePetHandler,
    debugCreatures,
    nearestPetId,
    petCreature,
    spawnCreatures,
    updateCreatures,
} from "./creatures";
import {
    STAR_TOTAL,
    playDebug,
    playEnter,
    playEvents,
    playExit,
    playFeed,
    playHud,
    playThrow,
    playUpdate,
} from "./play";
import type { PlayDebug } from "./play";
import type { CreatureDebug } from "./creatures";
import {
    SPAWN_X,
    SPAWN_YAW,
    SPAWN_Z,
    WATER_Y,
    colliders as habitatColliders,
    groundH,
    lakeD,
    placeNameAt,
    waterDepthAt,
} from "./ground";
import {
    applyHabitatLook,
    habRoot,
    habSky,
    homeNestCount,
    setWaterUnderwater,
    setWorldParticles,
    spawnRipple,
    updateDinoHomeNests,
    updateWorld,
} from "./world";
import { pollInputMode } from "../game/inputMode";
import { DINOS } from "../game/config";
import type { DinoId } from "../game/config";
import { camera as roomCamera, setPlayroomVisible } from "../game/stage";
import { lowTier, qualityTier } from "../game/perf";
import {
    flashCamera,
    habHold,
    resetHabHold,
    setHabHud,
    setHabToast,
    uiActions,
} from "../ui/ui";

const FOV = 62;
const EYE = 1.18;
const WALK = 3.4;
const RUN = 5.15;
const SWIM = 2.9;
const TURN = 2.35;
const LOOK_SENS = 0.0042;
const DIVE_SPEED = 1.75;
const RISE_SPEED = 2.2;
const SWIM_SINK = 0.34; // eye height above the water surface when surface-swimming (and initial dive depth)
const SWIM_ENTER_DEPTH = 1.12;
const SWIM_EXIT_DEPTH = 0.85;
// Gamepad (standard layout): left stick walk/turn, right stick free look, A jump/rise, B dive, X pet, Y camera, RT run, Start back home.
const PAD_DEAD = 0.22;
const PAD_LOOK_YAW = 2.3;
const PAD_LOOK_PITCH = 1.5;
const PAD_PITCH_MAX = 0.55;

const habCam = new PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, lowTier() ? 155 : 260);
habCam.rotation.order = "YXZ";

let prevPadLT = 0;
/** Last dino the player was close enough to care for: keeps its heart row in the HUD during the happy hop. */
let friendFocus: DinoId | "" = "";
const skyFog = new Fog(0xd0e9f7, lowTier() ? 62 : 92, lowTier() ? 148 : 250);
const waterFog = new Fog(0x1680a0, 2.5, 36);
let lastUnderwater = false;

/** Exposes the habitat camera so loading code can pre-compile shaders before revealing the world. */
export function habitatCamera(): PerspectiveCamera {
    return habCam;
}

// ---- runtime state -----------------------------------------------------------------------
let active = false;
let builtNow: DinoId[] = [];

function speciesName(id: DinoId): string {
    for (const d of DINOS) {
        if (d.id === id) {
            return d.name;
        }
    }
    return id;
}
let clock = 0;
let px = SPAWN_X;
let pz = SPAWN_Z;
let yaw = SPAWN_YAW;
let pitch = -0.05;
let camY = 0;
let jumpY = 0;
let vy = 0;
let grounded = true;
let swimming = false;
let diveDepth = 0;
let underwater = false;
let inWaterNowHud = false;
let bobT = 0;
let stepT = 0;
let splashT = 0;
let bubbleT = 0;
let toastT = 0;
let prevJump = false;
let petPulse = 0;

// Look-drag / tap state.
// -1 = no drag: the mouse's pointerId can be 0, so 0 cannot be the sentinel.
let dragId = -1;
let dragX = 0;
let dragY = 0;
let dragT = 0;
let dragDist = 0;

function targetCamY(): number {
    if (swimming) {
        return WATER_Y + SWIM_SINK - diveDepth;
    }
    return groundH(px, pz) + EYE + jumpY;
}

function resetPlayer(atX: number, atZ: number, faceYaw: number): void {
    px = atX;
    pz = atZ;
    yaw = faceYaw;
    pitch = -0.05;
    jumpY = 0;
    vy = 0;
    grounded = true;
    swimming = waterDepthAt(px, pz) > SWIM_ENTER_DEPTH;
    diveDepth = 0;
    camY = targetCamY();
    underwater = camY < WATER_Y - 0.06;
    bobT = 0;
    stepT = 0;
    splashT = 0.6;
    bubbleT = 0.8;
    dragId = -1;
}

// ---- pointer look (drag) + tap-to-pet ----------------------------------------------------
window.addEventListener("pointerdown", (e: PointerEvent) => {
    if (!active || dragId !== -1) {
        return;
    }
    dragId = e.pointerId;
    dragX = e.clientX;
    dragY = e.clientY;
    dragT = clock;
    dragDist = 0;
});

window.addEventListener("pointermove", (e: PointerEvent) => {
    if (!active || e.pointerId !== dragId) {
        return;
    }
    const dx = e.clientX - dragX;
    const dy = e.clientY - dragY;
    dragX = e.clientX;
    dragY = e.clientY;
    dragDist += Math.abs(dx) + Math.abs(dy);
    yaw -= dx * LOOK_SENS;
    pitch -= dy * LOOK_SENS * 0.8;
    if (pitch > 0.55) pitch = 0.55;
    if (pitch < -0.55) pitch = -0.55;
});

window.addEventListener("pointerup", (e: PointerEvent) => {
    if (e.pointerId !== dragId) {
        return;
    }
    dragId = -1;
    // A quick tap without dragging = pet the nearest friendly creature.
    if (active && dragDist < 12 && clock - dragT < 0.35 && anyPetAvailable()) {
        uiActions.pet();
    }
});

window.addEventListener("blur", () => {
    dragId = -1;
});

window.addEventListener("resize", () => {
    habCam.aspect = window.innerWidth / window.innerHeight;
    habCam.updateProjectionMatrix();
});

// ---- enter / exit ------------------------------------------------------------------------
export function habitatActive(): boolean {
    return active;
}

/** Opens the habitat with the currently built dinos. Returns false when nothing is built yet. */
export function enterHabitat(built: DinoId[]): boolean {
    if (built.length === 0) {
        return false;
    }
    builtNow = built.slice();
    setPlayroomVisible(false);
    habRoot.visible = true;
    setWorldParticles(true);
    updateDinoHomeNests(builtNow);
    spawnCreatures(builtNow, getHabSave().found);
    inWaterNowHud = false;
    playEnter();
    resetPlayer(SPAWN_X, SPAWN_Z, SPAWN_YAW);
    applyHabitatLook();
    lastUnderwater = underwater;
    setWaterUnderwater(underwater);
    scene.background = habSky;
    scene.fog = underwater ? waterFog : skyFog;
    scene.environmentIntensity = 0.16;
    habCam.far = lowTier() ? 155 : 260;
    habCam.aspect = window.innerWidth / window.innerHeight;
    habCam.updateProjectionMatrix();
    renderer.camera = habCam;
    setHabToast("");
    resetHabHold();
    toastT = 0;
    prevJump = true;
    friendFocus = "";
    active = true;
    clock = 0;
    habAmbience(false, true);
    indexHud();
    return true;
}

/** Closes the habitat and restores the playroom look. */
export function exitHabitat(): void {
    if (!active) {
        return;
    }
    active = false;
    habAmbience(false, false);
    clearCreatures();
    playExit();
    setWorldParticles(false);
    habRoot.visible = false;
    // Restore the playroom look (stage.ts values: background 0xe4f0f5, fog 19..44, exposure 0.88, env 0.04).
    scene.background = new Color(0xe4f0f5);
    scene.fog = new Fog(0xe4f0f5, 19, 44);
    scene.environmentIntensity = 0.04;
    renderer.toneMappingExposure = 0.88;
    const tier = qualityTier();
    renderer.bloom.enabled = tier > 0;
    renderer.bloom.threshold = 1.18;
    renderer.bloom.strength = tier >= 2 ? 0.18 : 0.1;
    renderer.bloom.radius = 0.28;
    renderer.camera = roomCamera;
    setPlayroomVisible(true);
    resetHabHold();
    setHabToast("");
    dragId = -1;
}

// ---- frame update ------------------------------------------------------------------------
function indexHud(): void {
    const ph = playHud(inWaterNowHud);
    const nearId = nearestPetId();
    if (nearId !== undefined) {
        friendFocus = nearId;
    }
    const friendPts = friendFocus !== "" ? friendPoints(friendFocus) : 0;
    setHabHud({
        swim: swimming,
        under: underwater,
        pet: anyPetAvailable(),
        play: ph.play,
        feed: ph.feed,
        snack: ph.snack,
        stars: ph.stars,
        starsTotal: STAR_TOTAL,
        found: getHabSave().found.length,
        total: builtNow.length,
        friend: friendPts,
    });
}

/** Brush action shared by the HUD Brush button, the B key and the gamepad left trigger. */
export function habBrush(): void {
    if (!active) {
        return;
    }
    if (anyPetAvailable()) {
        brushCreature();
    }
}

/** Play-pack actions shared by the HUD buttons, the gamepad bumpers and tests. */
export function habThrow(): void {
    if (!active) {
        return;
    }
    playThrow({ x: px, z: pz, yaw: yaw, pitch: pitch, camY: camY, inWater: inWaterNowHud });
}

export function habFeed(): void {
    if (!active) {
        return;
    }
    playFeed();
}

function padAxis(v: number, dead: number): number {
    if (v > dead) {
        return (v - dead) / (1 - dead);
    }
    if (v < -dead) {
        return (v + dead) / (1 - dead);
    }
    return 0;
}

function padRumble(weak: number, strong: number, seconds: number): void {
    const pad = input.gamepads.length > 0 ? input.gamepads[0] : undefined;
    if (pad !== undefined && pad.supportsRumble) {
        input.startGamepadRumble(pad.index, weak, strong, seconds);
    }
}

export function habUpdate(dt: number): void {
    if (!active) {
        return;
    }
    clock += dt;
    pollInputMode();

    // --- gamepad (safe when no controller is plugged in) ---
    let padFwd = 0;
    let padTurn = 0;
    let padLookX = 0;
    let padLookY = 0;
    let padA = false;
    let padB = false;
    let padRun = false;
    let padGoHome = false;
    let padPetNow = false;
    let padBrushNow = false;
    let padPhotoNow = false;
    let padPlayNow = false;
    let padFeedNow = false;
    const pad = input.gamepads.length > 0 ? input.gamepads[0] : undefined;
    if (pad !== undefined) {
        const ax = pad.axes;
        padFwd = -padAxis(ax[1] ?? 0, PAD_DEAD);
        padTurn = -padAxis(ax[0] ?? 0, PAD_DEAD);
        padLookX = padAxis(ax[2] ?? 0, PAD_DEAD);
        padLookY = padAxis(ax[3] ?? 0, PAD_DEAD);
        const b0 = pad.buttons[0];
        const b1 = pad.buttons[1];
        const b2 = pad.buttons[2];
        const b3 = pad.buttons[3];
        const b7 = pad.buttons[7];
        const b4 = pad.buttons[4];
        const b5 = pad.buttons[5];
        const b9 = pad.buttons[9];
        const b12 = pad.buttons[12];
        const b13 = pad.buttons[13];
        const b14 = pad.buttons[14];
        const b15 = pad.buttons[15];
        const b6 = pad.buttons[6];
        const ltNow = b6 !== undefined ? b6.value : 0;
        padBrushNow = ltNow > 0.35 && prevPadLT <= 0.35;
        prevPadLT = ltNow;
        padA = b0 !== undefined && b0.pressed;
        padB = b1 !== undefined && b1.pressed;
        padPetNow = b2 !== undefined && b2.justPressed;
        padPhotoNow = b3 !== undefined && b3.justPressed;
        padRun = b7 !== undefined && b7.value > 0.35;
        padPlayNow = b5 !== undefined && b5.justPressed;
        padFeedNow = b4 !== undefined && b4.justPressed;
        padGoHome = b9 !== undefined && b9.justPressed;
        if (b12 !== undefined && b12.pressed) padFwd += 1;
        if (b13 !== undefined && b13.pressed) padFwd -= 1;
        if (b14 !== undefined && b14.pressed) padTurn += 1;
        if (b15 !== undefined && b15.pressed) padTurn -= 1;
    }
    if (padGoHome) {
        uiActions.habHome();
        return;
    }
    if (padPetNow && anyPetAvailable()) {
        petCreature();
    }
    if (padBrushNow && anyPetAvailable()) {
        brushCreature();
    }
    // --- keyboard shortcuts (mouse users can also click the on-screen action buttons) ---
    if (input.keyboard.justPressed("Escape")) {
        uiActions.habHome();
        return;
    }
    if (input.keyboard.justPressed("KeyE") && anyPetAvailable()) {
        petCreature();
    }
    if (input.keyboard.justPressed("KeyB") && anyPetAvailable()) {
        brushCreature();
    }
    if (input.keyboard.justPressed("KeyF")) {
        habFeed();
    }
    if (input.keyboard.justPressed("KeyR")) {
        habThrow();
    }
    if (input.keyboard.justPressed("KeyP")) {
        capturePhoto();
    }
    if (padPhotoNow) {
        capturePhoto();
    }
    if (padPlayNow) {
        habThrow();
    }
    if (padFeedNow) {
        habFeed();
    }
    // Right stick free look (same limits as drag-look; pauses auto-level while in use).
    const padLooking = padLookX !== 0 || padLookY !== 0;
    if (padLooking) {
        yaw -= padLookX * PAD_LOOK_YAW * dt;
        pitch -= padLookY * PAD_LOOK_PITCH * dt;
        if (pitch > PAD_PITCH_MAX) pitch = PAD_PITCH_MAX;
        if (pitch < -PAD_PITCH_MAX) pitch = -PAD_PITCH_MAX;
    }

    // --- controls (keyboard + on-screen buttons + gamepad; look-drag adds yaw / pitch) ---
    const holdWalk = input.keyboard.isDown("KeyW") || input.keyboard.isDown("ArrowUp") || habHold.walk;
    const holdBack = input.keyboard.isDown("KeyS") || input.keyboard.isDown("ArrowDown");
    const holdLeft = input.keyboard.isDown("KeyA") || input.keyboard.isDown("ArrowLeft") || habHold.left;
    const holdRight = input.keyboard.isDown("KeyD") || input.keyboard.isDown("ArrowRight") || habHold.right;
    const holdUp = input.keyboard.isDown("Space") || habHold.up || padA;
    const holdDown = input.keyboard.isDown("KeyC") || input.keyboard.isDown("ControlLeft") || habHold.down || padB;
    const running = input.keyboard.isDown("ShiftLeft") || input.keyboard.isDown("ShiftRight") || padRun;
    const jumpPressed = holdUp && !prevJump;
    prevJump = holdUp;

    let turn = 0;
    if (holdLeft) turn += 1;
    if (holdRight) turn -= 1;
    turn -= habHold.stickX;
    turn += padTurn;
    yaw += turn * TURN * dt;

    // --- horizontal movement ---
    let fwd = 0;
    if (holdWalk) fwd += 1;
    if (holdBack) fwd -= 1;
    fwd += habHold.stickY;
    fwd += padFwd;
    if (fwd > 1) fwd = 1;
    if (fwd < -1) fwd = -1;
    if (fwd > -0.02 && fwd < 0.02) fwd = 0;
    const depthHere = waterDepthAt(px, pz);
    if (swimming) {
        if (depthHere < SWIM_EXIT_DEPTH && diveDepth < 0.08) {
            swimming = false;
            habSfx("step", 0.3, 0.85, px, WATER_Y, pz);
        }
    } else if (depthHere > SWIM_ENTER_DEPTH) {
        swimming = true;
        diveDepth = 0;
        habSfx("splash", 0.62, 1.0, px, WATER_Y, pz);
    }

    const speed = swimming ? SWIM : running ? RUN : WALK;
    const v = fwd >= 0 ? fwd * speed : fwd * speed * 0.55;
    if (v !== 0) {
        let nx = px + Math.cos(yaw) * v * dt;
        let nz = pz - Math.sin(yaw) * v * dt;
        const pushed = resolvePlayer(nx, nz, swimming ? 0.55 : 0.42);
        nx = pushed.x;
        nz = pushed.z;
        px = nx;
        pz = nz;
    }

    // --- vertical: jump on land, dive / rise while swimming ---
    if (swimming) {
        if (holdDown) {
            diveDepth += DIVE_SPEED * dt;
        }
        if (holdUp) {
            diveDepth -= RISE_SPEED * dt;
        }
        if (diveDepth < 0) diveDepth = 0;
        const maxDive = waterDepthAt(px, pz) - 0.92;
        const cap = maxDive < 0.25 ? 0.25 : maxDive > 2.5 ? 2.5 : maxDive;
        if (diveDepth > cap) {
            diveDepth = cap;
        }
        jumpY = 0;
        vy = 0;
        grounded = true;
    } else {
        diveDepth = 0;
        if (jumpPressed && grounded) {
            vy = 4.9;
            grounded = false;
            habSfx("hop", 0.42, 1.0, px, groundH(px, pz), pz);
        }
        if (!grounded) {
            vy -= 13.5 * dt;
            jumpY += vy * dt;
            if (jumpY <= 0) {
                jumpY = 0;
                vy = 0;
                grounded = true;
                habSfx("step", 0.34, 0.8, px, groundH(px, pz), pz);
            }
        }
    }

    // --- camera height smoothing + underwater hysteresis ---
    const ty = targetCamY();
    camY += (ty - camY) * Math.min(1, dt * (swimming ? 5.5 : 9));
    if (!underwater && camY < WATER_Y - 0.06) {
        underwater = true;
        markDived();
        habSfx("splash", 0.3, 1.4, px, camY, pz);
    } else if (underwater && camY > WATER_Y + 0.06) {
        underwater = false;
        habSfx("splash", 0.22, 1.25, px, WATER_Y, pz);
    }
    if (underwater !== lastUnderwater) {
        lastUnderwater = underwater;
        scene.fog = underwater ? waterFog : skyFog;
        setWaterUnderwater(underwater);
        habAmbience(underwater, true);
    }

    // Gentle head bob & auto-level so the horizon stays comfy.
    const moving = fwd !== 0;
    let bob = 0;
    if (swimming) {
        bob = Math.sin(clock * 2.1) * 0.035 + Math.sin(clock * 1.3) * 0.02;
        if (moving) {
            bob += Math.sin(clock * 4.2) * 0.02;
        }
        if (!padLooking) {
            pitch += (-0.06 - pitch) * Math.min(1, dt * (moving ? 1.6 : 0.8));
        }
    } else {
        if (moving && grounded) {
            bobT += dt * (running ? 12.5 : 9.2);
            bob = Math.sin(bobT) * 0.038;
        }
        if (!padLooking) {
            pitch += (0 - pitch) * Math.min(1, dt * (moving ? 0.9 : 0.25));
        }
    }

    habCam.position.set(px, camY + bob, pz);
    habCam.rotation.set(pitch, yaw - Math.PI * 0.5, 0);
    habCam.updateMatrixWorld(true);

    // --- footsteps / water / underwater sounds ---
    stepT -= dt;
    if (stepT <= 0 && moving && !swimming && grounded) {
        habSfx("step", running ? 0.32 : 0.25, 0.88 + Math.random() * 0.26, px, groundH(px, pz), pz);
        stepT = running ? 0.3 : 0.42;
    }
    splashT -= dt;
    if (splashT <= 0 && swimming && !underwater) {
        habSfx("splash", 0.1 + Math.min(0.12, Math.abs(v) * 0.03), 1.25 + Math.random() * 0.25, px, WATER_Y, pz);
        spawnRipple(px, pz, 2.2);
        splashT = 0.75 + Math.random() * 0.6;
    }
    bubbleT -= dt;
    if (bubbleT <= 0 && underwater) {
        habSfx("bubble", 0.22, 0.8 + Math.random() * 0.5, px, camY, pz);
        bubbleT = 0.8 + Math.random() * 0.9;
    }

    // --- world, creatures, HUD ---
    updateWorld(dt, px, pz);
    const feet = swimming ? WATER_Y : groundH(px, pz) + jumpY;
    const inWaterNow = swimming || waterDepthAt(px, pz) > 0.25 || underwater;
    inWaterNowHud = inWaterNow;
    playUpdate(dt, { x: px, z: pz, yaw: yaw, pitch: pitch, camY: camY + bob, inWater: inWaterNow });
    updateCreatures(dt, px, camY + bob, pz, inWaterNow, feet);
    if (petPulse > 0) {
        petPulse -= dt;
    }
    indexHud();

    // --- toast timer ---
    if (toastT > 0) {
        toastT -= dt;
        if (toastT <= 0) {
            setHabToast("");
        }
    }
}

function resolvePlayer(nx: number, nz: number, radius: number): { x: number; z: number } {
    // Local copy of the collision routine keeps the player slide smooth around trunks and rocks.
    let x = nx;
    let z = nz;
    for (let iter = 0; iter < 2; iter++) {
        for (const c of habitatColliders) {
            const dx = x - c.x;
            const dz = z - c.z;
            const rr = c.r + radius;
            const d2 = dx * dx + dz * dz;
            if (d2 < rr * rr && d2 > 0.00001) {
                const d = Math.sqrt(d2);
                x = c.x + (dx / d) * rr;
                z = c.z + (dz / d) * rr;
            }
        }
    }
    const r = Math.sqrt(x * x + z * z);
    const maxR = 64;
    if (r > maxR) {
        x = (x / r) * maxR;
        z = (z / r) * maxR;
    }
    return { x: x, z: z };
}

// ---- event wiring ------------------------------------------------------------------------
creatureEvents.found = (id: DinoId, name: string): void => {
    addFound(id);
    habUiSfx("discover", 0.62);
    padRumble(0.45, 0.25, 0.25);
    setHabToast(name + " found!");
    toastT = 2.8;
};

function dinoDisplayName(id: DinoId): string {
    for (const def of DINOS) {
        if (def.id === id) {
            return def.name;
        }
    }
    return id;
}

/** Every care action (pet, feed, fetch, brush) fills one friendship heart; full hearts celebrate. */
function awardCare(id: DinoId, kind: string): void {
    const before = friendPoints(id);
    const now = addFriendPoint(id);
    if (now <= before) {
        return;
    }
    petPulse = 0.4;
    if (kind === "brush") {
        habSfx("bubble", 0.4, 1.35, px, camY, pz);
    }
    padRumble(0.22, 0.12, 0.18);
    if (now >= MAX_FRIEND_POINTS && before < MAX_FRIEND_POINTS) {
        setHabToast(dinoDisplayName(id) + " is your best friend!");
        toastT = 2.8;
        habUiSfx("discover", 0.66);
        padRumble(0.45, 0.25, 0.3);
    }
}

creaturePetHandler.pet = (id: DinoId): void => {
    addPetFriend(id);
    habUiSfx("chime", 0.6);
    awardCare(id, "pet");
};

creatureBrushHandler.brush = (id: DinoId): void => {
    awardCare(id, "brush");
};

creatureFeedHandler.feed = (id: DinoId): void => {
    habSfx("hop", 0.5, 0.82, px, camY, pz);
    padRumble(0.28, 0.15, 0.25);
    awardCare(id, "feed");
};

playEvents.fetched = (id: DinoId): void => {
    awardCare(id, "fetch");
};

playEvents.toast = (text: string, seconds: number): void => {
    setHabToast(text);
    toastT = seconds;
};

// ---- photo mode --------------------------------------------------------------------------
const photoV = new Vector3();

function viewDot(x: number, y: number, z: number): number {
    const cp = Math.cos(pitch);
    const fx = Math.cos(yaw) * cp;
    const fy = Math.sin(pitch);
    const fz = -Math.sin(yaw) * cp;
    const vx = x - px;
    const vy = y - camY;
    const vz = z - pz;
    const d = Math.sqrt(vx * vx + vy * vy + vz * vz);
    if (d < 0.001) {
        return -1;
    }
    return (vx * fx + vy * fy + vz * fz) / d;
}

/** Takes a photo of the best dino in the camera frame. Returns that dino, or undefined if none is in view. */
export function capturePhoto(): DinoId | undefined {
    if (!active) {
        return undefined;
    }
    const all = debugCreatures(px, pz);
    let best: DinoId | undefined = undefined;
    let bestScore = 1e9;
    for (const c of all) {
        const cy = c.y + 0.45;
        if (c.dist > 26 || viewDot(c.x, cy, c.z) < 0.5) {
            continue;
        }
        photoV.set(c.x, cy, c.z).project(habCam);
        const off = Math.sqrt(photoV.x * photoV.x + photoV.y * photoV.y * 0.72);
        if (off > 0.8) {
            continue;
        }
        const score = off + c.dist * 0.012;
        if (score < bestScore) {
            bestScore = score;
            best = c.id;
        }
    }
    if (best === undefined) {
        habUiSfx("click", 0.42, 0.8);
        setHabToast("Look at a dino!");
        toastT = 1.7;
        return undefined;
    }
    addPhoto(best, placeNameAt(px, pz));
    flashCamera();
    habSfx("splash", 0.22, 2.1, px, camY, pz);
    habUiSfx("photo", 0.7);
    setHabToast(speciesName(best) + " photo!");
    toastT = 2.3;
    return best;
}

// ---- test / debug hooks ------------------------------------------------------------------
export type HabDebug = {
    active: boolean;
    x: number;
    z: number;
    y: number;
    yaw: number;
    pitch: number;
    waterDepth: number;
    swimming: boolean;
    underwater: boolean;
    grounded: boolean;
    jumpY: number;
    lakeD: number;
    found: DinoId[];
    built: DinoId[];
    photos: number;
    pets: DinoId[];
    /** Friendship hearts (0..3) per dino. */
    friends: Record<DinoId, number>;
    /** Nearest dino whose care buttons are available right now ("" when none). */
    near: DinoId | "";
    /** Nest beds currently placed in the Dino Home meadow (one per built dino). */
    nests: number;
    creatures: CreatureDebug[];
    play: PlayDebug;
};

function friendsCopy(): Record<DinoId, number> {
    const f = getHabSave().friends;
    return {
        trike: f.trike,
        trex: f.trex,
        brachio: f.brachio,
        steg: f.steg,
        ptero: f.ptero,
        sarc: f.sarc,
        mega: f.mega,
        anky: f.anky,
        para: f.para,
    };
}

export function habDebug(): HabDebug {
    const save = getHabSave();
    return {
        active: active,
        x: px,
        z: pz,
        y: camY,
        yaw: yaw,
        pitch: pitch,
        waterDepth: waterDepthAt(px, pz),
        swimming: swimming,
        underwater: underwater,
        grounded: grounded,
        jumpY: jumpY,
        lakeD: lakeD(px, pz),
        found: save.found.slice(),
        built: builtNow.slice(),
        photos: save.photos.length,
        pets: save.pets.slice(),
        friends: friendsCopy(),
        near: nearestPetId() ?? "",
        nests: homeNestCount(),
        creatures: debugCreatures(px, pz),
        play: playDebug(inWaterNowHud),
    };
}

/** Moves the player instantly (used by tests and demos). */
export function habSetPlayer(atX: number, atZ: number, faceYaw: number): void {
    resetPlayer(atX, atZ, faceYaw);
    habCam.position.set(px, camY, pz);
    habCam.rotation.set(pitch, yaw - Math.PI * 0.5, 0);
    habCam.updateMatrixWorld(true);
}

/** Points the camera toward a world position without moving the player. */
export function habLookAt(tx: number, ty: number, tz: number): void {
    const dx = tx - px;
    const dz = tz - pz;
    const dy = ty - camY;
    yaw = Math.atan2(-dz, dx);
    const flat = Math.sqrt(dx * dx + dz * dz);
    let p = Math.atan2(dy, Math.max(0.001, flat));
    if (p > 0.55) p = 0.55;
    if (p < -0.55) p = -0.55;
    pitch = p;
    habCam.rotation.set(pitch, yaw - Math.PI * 0.5, 0);
    habCam.updateMatrixWorld(true);
}

/** Clears the saved habitat discoveries, photos and friends (tests only). */
export function resetHabitatSave(): void {
    resetHabData();
}
