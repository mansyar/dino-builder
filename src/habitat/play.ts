// Play pack for the habitat: Fetch (ball + chasing friend), Star Hunt (12 hidden stars) and Snack Time (berries, leaves, fish).
import { Group, Object3D, Vector3 } from "three";
import { sparkleBurst, confettiBurst } from "../game/effects";
import { DINOS } from "../game/config";
import type { DinoId } from "../game/config";
import { habSfx, habUiSfx } from "./habAudio";
import { addFetch, addSnack, addStarIndex, getHabSave, hasStarIndex } from "./habSave";
import { anyFetchReady, anyPetAvailable, feedCreature, fetchActive, fetchCarry, setFetchBall, startFetch } from "./creatures";
import { WATER_Y, colliders, groundH, waterDepthAt } from "./ground";
import { habRoot } from "./world";
import { loadedNature } from "../game/models";
import { qualityTier } from "../game/perf";
import { setHabToast } from "../ui/ui";

export const playEvents = {
    toast: (text: string, seconds: number): void => {
        void seconds;
        setHabToast(text);
    },
    fetched: (id: DinoId): void => {
        void id;
    },
};

export type PlayCtx = { x: number; z: number; yaw: number; pitch: number; camY: number; inWater: boolean };
export type BallState = "none" | "held" | "flying" | "chase";
export type FoodKind = "berry" | "leaf" | "fish";

type StarSpot = { x: number; y: number; z: number; under: boolean; node: Object3D; taken: boolean };
type FoodSpot = { kind: FoodKind; x: number; y: number; z: number; node: Object3D; timer: number; taken: boolean };

const playRoot = new Group();
playRoot.name = "PlayPack";
habRoot.add(playRoot);

// Pickups are laid out at setup as empty holders; the visible prop clones are attached the first time
// the habitat opens (fillPlayModels), once the nature kit has finished its background load in world.ts.
const pendingModels: { holder: Object3D; name: string; filled: boolean }[] = [];

function prototype(name: string): Object3D {
    const holder = new Group();
    holder.name = "Play_" + name;
    pendingModels.push({ holder: holder, name: name, filled: false });
    return holder;
}

function fillPlayModels(): void {
    const nat = loadedNature();
    if (nat === undefined) {
        return;
    }
    for (const pm of pendingModels) {
        if (pm.filled) {
            continue;
        }
        const src = nat.scene.getObjectByName(pm.name);
        if (src === undefined) {
            continue;
        }
        const clone = src.clone(true);
        const allowShadows = qualityTier() > 0;
        clone.traverse((o: Object3D) => {
            o.castShadow = allowShadows;
        });
        pm.holder.add(clone);
        pm.filled = true;
    }
}

function planDist(ax: number, az: number, bx: number, bz: number): number {
    const dx = ax - bx;
    const dz = az - bz;
    return Math.sqrt(dx * dx + dz * dz);
}

function clearOfColliders(x: number, z: number, margin: number): { x: number; z: number } {
    let ox = x;
    let oz = z;
    for (let iter = 0; iter < 3; iter++) {
        for (const c of colliders) {
            const dx = ox - c.x;
            const dz = oz - c.z;
            const rr = c.r + margin;
            const d = Math.sqrt(dx * dx + dz * dz);
            if (d < rr) {
                if (d < 0.001) {
                    ox = c.x + rr;
                } else {
                    ox = c.x + (dx / d) * rr;
                    oz = c.z + (dz / d) * rr;
                }
            }
        }
    }
    return { x: ox, z: oz };
}

function dinoName(id: DinoId): string {
    for (const d of DINOS) {
        if (d.id === id) {
            return d.name;
        }
    }
    return "Your friend";
}

// ---- Star Hunt ---------------------------------------------------------------------------
const STAR_DEFS: { x: number; z: number; under: boolean }[] = [
    { x: 6, z: 14, under: false },
    { x: 2, z: 4, under: false },
    { x: 17, z: -6, under: false },
    { x: 27, z: -14, under: false },
    { x: 34, z: -24, under: false },
    { x: 22, z: -30, under: false },
    { x: -6, z: 22, under: false },
    { x: -28, z: 4, under: false },
    { x: 36, z: 8, under: false },
    { x: -30, z: -34, under: false },
    { x: -16, z: -16, under: true },
    { x: -24, z: -10, under: true },
];
export const STAR_TOTAL = STAR_DEFS.length;
const stars: StarSpot[] = [];

for (const d of STAR_DEFS) {
    let sx = d.x;
    let sz = d.z;
    if (!d.under) {
        const p = clearOfColliders(sx, sz, 1.0);
        sx = p.x;
        sz = p.z;
    }
    const sy = d.under ? WATER_Y - 1.15 : groundH(sx, sz) + 0.85;
    const node = prototype("StarProp");
    node.position.set(sx, sy, sz);
    node.scale.setScalar(d.under ? 0.7 : 0.82);
    node.visible = false;
    playRoot.add(node);
    stars.push({ x: sx, y: sy, z: sz, under: d.under, node: node, taken: false });
}

export function starPos(i: number): { x: number; y: number; z: number; under: boolean } | undefined {
    const s = stars[i];
    if (s === undefined) {
        return undefined;
    }
    return { x: s.x, y: s.y, z: s.z, under: s.under };
}

// ---- Snack Time --------------------------------------------------------------------------
const FOOD_DEFS: { kind: FoodKind; x: number; z: number }[] = [
    { kind: "berry", x: 8, z: 12 },
    { kind: "berry", x: -3, z: 9 },
    { kind: "berry", x: -12, z: 4 },
    { kind: "berry", x: 24, z: -20 },
    { kind: "berry", x: 33, z: -27 },
    { kind: "berry", x: 4, z: 22 },
    { kind: "leaf", x: 14, z: 4 },
    { kind: "leaf", x: -6, z: -2 },
    { kind: "leaf", x: 20, z: -12 },
    { kind: "leaf", x: 30, z: -10 },
    { kind: "leaf", x: -22, z: 14 },
    { kind: "fish", x: -7.5, z: 0.1 },
    { kind: "fish", x: -4.3, z: -30.6 },
    { kind: "fish", x: -37, z: -16 },
];
export const FOOD_TOTAL = FOOD_DEFS.length;
const FOOD_PROTO: Record<FoodKind, string> = { berry: "SnackBerry", leaf: "SnackLeaf", fish: "SnackFish" };
const foods: FoodSpot[] = [];

for (const d of FOOD_DEFS) {
    const p = clearOfColliders(d.x, d.z, 0.9);
    const fy = d.kind === "fish" ? Math.max(groundH(p.x, p.z), WATER_Y - 0.12) : groundH(p.x, p.z) - 0.02;
    const node = prototype(FOOD_PROTO[d.kind]);
    node.position.set(p.x, fy, p.z);
    node.scale.setScalar(1.25);
    node.visible = false;
    playRoot.add(node);
    foods.push({ kind: d.kind, x: p.x, y: fy, z: p.z, node: node, timer: 0, taken: false });
}

export function foodPos(i: number): { kind: FoodKind; x: number; y: number; z: number } | undefined {
    const f = foods[i];
    if (f === undefined) {
        return undefined;
    }
    return { kind: f.kind, x: f.x, y: f.y, z: f.z };
}

// ---- Fetch -------------------------------------------------------------------------------
const BALL_SCALE = 1.25;
const BALL_HELD_SCALE = 0.5;
const BALL_R = 0.125 * BALL_SCALE;
const ballNode = prototype("BallToy");
ballNode.scale.setScalar(BALL_SCALE);
ballNode.visible = false;
playRoot.add(ballNode);

let ballState: BallState = "none";
let fetchId: DinoId | undefined = undefined;
let ballGroundT = 0;
let ballSpin = 0;
let clockP = 0;
let snackKind: FoodKind | "" = "";
const ballPos = new Vector3();
const ballVel = new Vector3();
const burstAt = new Vector3();

function clearBall(): void {
    ballState = "none";
    fetchId = undefined;
    ballNode.visible = false;
}

export function playEnter(): void {
    fillPlayModels();
    clearBall();
    snackKind = "";
    clockP = 0;
    for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        if (s !== undefined) {
            s.taken = hasStarIndex(i);
            s.node.visible = !s.taken;
        }
    }
    for (const f of foods) {
        f.taken = false;
        f.timer = 0;
        f.node.visible = true;
    }
}

export function playExit(): void {
    clearBall();
    snackKind = "";
}

function returnBall(text: string): void {
    ballState = "held";
    fetchId = undefined;
    ballNode.scale.setScalar(BALL_HELD_SCALE);
    ballNode.visible = true;
    if (text !== "") {
        playEvents.toast(text, 1.9);
    }
}

function settleBall(ctx: PlayCtx): void {
    const id = startFetch(ctx.x, ctx.z, ctx.inWater);
    if (id === undefined) {
        returnBall("Ball back!");
        return;
    }
    fetchId = id;
    setFetchBall(ballPos.x, ballPos.z);
    ballState = "chase";
    habSfx("hop", 0.4, 1.25, ballPos.x, ballPos.y, ballPos.z);
}

function updateFlying(dt: number, ctx: PlayCtx): void {
    ballGroundT += dt;
    ballVel.y -= 13.5 * dt;
    ballPos.x += ballVel.x * dt;
    ballPos.y += ballVel.y * dt;
    ballPos.z += ballVel.z * dt;
    const rr = Math.sqrt(ballPos.x * ballPos.x + ballPos.z * ballPos.z);
    if (rr > 58) {
        ballPos.x = (ballPos.x / rr) * 58;
        ballPos.z = (ballPos.z / rr) * 58;
        ballVel.x *= -0.3;
        ballVel.z *= -0.3;
    }
    const depth = waterDepthAt(ballPos.x, ballPos.z);
    const floor = depth > 0.06 ? WATER_Y + 0.02 : groundH(ballPos.x, ballPos.z);
    const rest = floor + BALL_R;
    if (ballPos.y < rest) {
        ballPos.y = rest;
        if (depth > 0.22) {
            // Splashed into the lake: it floats for a moment, then the ball comes back.
            ballVel.set(ballVel.x * 0.3, 0, ballVel.z * 0.3);
            ballGroundT = 3;
        } else {
            if (Math.abs(ballVel.y) > 1.1) {
                habSfx("thud", 0.35, 1.5, ballPos.x, ballPos.y, ballPos.z);
            }
            ballVel.y = -ballVel.y * 0.42;
            ballVel.x *= 0.68;
            ballVel.z *= 0.68;
        }
    }
    ballSpin += dt * 9;
    if (ballPos.y <= rest + 0.03) {
        ballNode.position.copy(ballPos);
        ballNode.rotation.set(ballSpin, 0, ballSpin * 0.4);
    } else {
        ballNode.position.copy(ballPos);
        ballNode.rotation.set(ballSpin * 0.5, 0, ballSpin * 0.2);
    }
    const hs = Math.sqrt(ballVel.x * ballVel.x + ballVel.z * ballVel.z);
    const onFloor = ballPos.y <= rest + 0.025;
    if ((onFloor && hs < 0.9 && Math.abs(ballVel.y) < 1.0) || ballGroundT > 2.6) {
        settleBall(ctx);
    }
}

function updateChase(dt: number): void {
    const activeId = fetchActive();
    const carry = fetchCarry();
    if (activeId === undefined) {
        // The friend brought the ball back!
        const nm = fetchId === undefined ? "Your friend" : dinoName(fetchId);
        if (fetchId !== undefined) {
            playEvents.fetched(fetchId);
        }
        addFetch();
        burstAt.set(ballPos.x, ballPos.y + 0.35, ballPos.z);
        sparkleBurst(burstAt, 10);
        habUiSfx("chime", 0.6, 1.25);
        returnBall(nm + " got it!");
        return;
    }
    if (carry.hasBall) {
        ballPos.set(carry.x, carry.y, carry.z);
        ballSpin += dt * 6;
        ballNode.position.copy(ballPos);
        ballNode.rotation.set(ballSpin * 0.6, ballSpin, 0);
    } else {
        ballNode.position.copy(ballPos);
    }
}

function poseHeldBall(ctx: PlayCtx): void {
    const hx = Math.cos(ctx.yaw);
    const hz = -Math.sin(ctx.yaw);
    ballPos.set(
        ctx.x + hx * 0.62 - hz * 0.36,
        ctx.camY - 0.34 + Math.sin(clockP * 2.4) * 0.012,
        ctx.z + hz * 0.62 + hx * 0.36,
    );
    ballNode.position.copy(ballPos);
    ballNode.rotation.set(0.4, clockP * 0.7, 0.2);
    ballNode.scale.setScalar(BALL_HELD_SCALE);
    ballNode.visible = true;
}

export function playThrow(ctx: PlayCtx): boolean {
    if (ballState === "flying" || ballState === "chase") {
        return false;
    }
    if (!anyFetchReady(ctx.inWater)) {
        return false;
    }
    const hx = Math.cos(ctx.yaw);
    const hz = -Math.sin(ctx.yaw);
    const cp = Math.cos(ctx.pitch * 0.5);
    const len = 7.4;
    ballPos.set(ctx.x + hx * 0.66 - hz * 0.34, ctx.camY - 0.22 + Math.max(0, Math.sin(ctx.pitch)) * 0.4, ctx.z + hz * 0.66 + hx * 0.34);
    ballVel.set(hx * len * cp, 3.15, hz * len * cp);
    ballState = "flying";
    fetchId = undefined;
    ballGroundT = 0;
    ballSpin = 0;
    ballNode.scale.setScalar(BALL_SCALE);
    ballNode.position.copy(ballPos);
    ballNode.visible = true;
    habUiSfx("click", 0.55, 1.3);
    return true;
}

// ---- Snack Time actions ------------------------------------------------------------------
function pickFood(f: FoodSpot): void {
    f.taken = true;
    f.timer = 16;
    f.node.visible = false;
    snackKind = f.kind;
    habUiSfx("chime", 0.45, f.kind === "fish" ? 0.8 : 1.05);
    playEvents.toast(f.kind === "berry" ? "Berries!" : f.kind === "leaf" ? "Leaves!" : "Fish!", 1.5);
}

export function playFeed(): boolean {
    if (snackKind === "") {
        return false;
    }
    const id = feedCreature();
    if (id === undefined) {
        return false;
    }
    snackKind = "";
    addSnack();
    playEvents.toast(dinoName(id) + " says yum!", 2.1);
    return true;
}

function collectStar(i: number, s: StarSpot): void {
    s.taken = true;
    s.node.visible = false;
    addStarIndex(i);
    const total = getHabSave().stars.length;
    burstAt.set(s.x, s.node.position.y, s.z);
    sparkleBurst(burstAt, 16);
    habUiSfx("chime", 0.7, 0.95 + total * 0.035);
    if (total >= STAR_TOTAL) {
        confettiBurst(burstAt, 46, 1.1);
        playEvents.toast("All " + STAR_TOTAL + " stars found!", 2.8);
    } else {
        playEvents.toast("Star " + total + " / " + STAR_TOTAL + "!", 1.7);
    }
}

// ---- frame update ------------------------------------------------------------------------
export function playUpdate(dt: number, ctx: PlayCtx): void {
    clockP += dt;
    // Stars: spin, bob and get collected when the child walks (or dives) into them.
    for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        if (s === undefined || s.taken) {
            continue;
        }
        s.node.rotation.y = clockP * 1.6 + i * 0.7;
        s.node.position.y = s.y + Math.sin(clockP * 2.2 + i * 1.3) * 0.1;
        const hd = planDist(ctx.x, ctx.z, s.x, s.z);
        const vok = s.under ? Math.abs(ctx.camY - s.y) < 1.1 : Math.abs(ctx.camY - s.y) < 2.2;
        if (hd < 1.35 && vok) {
            collectStar(i, s);
        }
    }
    // Snacks: wobble, respawn and get picked up when the hands are empty.
    for (let i = 0; i < foods.length; i++) {
        const f = foods[i];
        if (f === undefined) {
            continue;
        }
        if (f.taken) {
            f.timer -= dt;
            if (f.timer <= 0) {
                f.taken = false;
                f.node.visible = true;
            }
            continue;
        }
        f.node.rotation.y = Math.sin(clockP * 1.1 + i) * 0.25;
        f.node.position.y = f.y + 0.04 + Math.sin(clockP * 2.5 + i * 0.9) * 0.03;
        if (snackKind === "") {
            const hd = planDist(ctx.x, ctx.z, f.x, f.z);
            if (hd < 1.35 && Math.abs(ctx.camY - (f.y + 0.2)) < 2.3) {
                pickFood(f);
            }
        }
    }
    // Ball: appears in hand when a friend is ready to play, then flies, is chased and comes back.
    if (ballState === "none" && anyFetchReady(ctx.inWater)) {
        ballState = "held";
        ballNode.visible = true;
    }
    if (ballState === "held") {
        poseHeldBall(ctx);
    } else if (ballState === "flying") {
        updateFlying(dt, ctx);
    } else if (ballState === "chase") {
        updateChase(dt);
    } else {
        ballNode.visible = false;
    }
}

// ---- HUD / debug -------------------------------------------------------------------------
export type PlayHud = { play: boolean; feed: boolean; snack: FoodKind | ""; stars: number };

export function playHud(inWater: boolean): PlayHud {
    const ready = anyFetchReady(inWater) && (ballState === "none" || ballState === "held");
    const feed = snackKind !== "" && anyPetAvailable();
    return { play: ready, feed: feed, snack: snackKind, stars: getHabSave().stars.length };
}

export type PlayDebug = {
    ball: BallState;
    hasBall: boolean;
    fetching: string;
    fetchCount: number;
    stars: number;
    starsTotal: number;
    snack: string;
    snacks: number;
    playReady: boolean;
    feedReady: boolean;
};

export function playDebug(inWater: boolean): PlayDebug {
    const save = getHabSave();
    const hud = playHud(inWater);
    const activeId = fetchActive();
    return {
        ball: ballState,
        hasBall: fetchCarry().hasBall,
        fetching: activeId === undefined ? "" : activeId,
        fetchCount: save.fetch,
        stars: save.stars.length,
        starsTotal: STAR_TOTAL,
        snack: snackKind,
        snacks: save.snacks,
        playReady: hud.play,
        feedReady: hud.feed,
    };
}
