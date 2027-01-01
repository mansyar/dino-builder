// Living toy creatures for the habitat: procedural rig animation (idle, walk, swim, flap, hop),
// dog-like curiosity (hide -> notice -> playful follow -> happy petting) and rising heart bursts.
import { renderer } from "clay";
import { Group, Mesh, Object3D } from "three";
import { DINOS } from "../game/config";
import type { DinoId } from "../game/config";
import { loadedDino, loadedNature } from "../game/models";
import { qualityTier } from "../game/perf";
import { creatureCall, habSfx } from "./habAudio";
import {
    BRACHIO_HOME_X,
    BRACHIO_HOME_Z,
    HERO_TREE_X,
    HERO_TREE_Z,
    LAKE_RX,
    LAKE_X,
    LAKE_Z,
    SARC_HOME_X,
    SARC_HOME_Z,
    SPAWN_X,
    SPAWN_Z,
    STEG_HOME_X,
    STEG_HOME_Z,
    TREX_HOME_X,
    TREX_HOME_Z,
    TRIKE_HOME_X,
    TRIKE_HOME_Z,
    WATER_Y,
    groundH,
    lakeD,
    waterDepthAt,
    yawToFace,
} from "./ground";
import { habRoot, resolveCollisions, spawnRipple } from "./world";


// Creature models come from the shared lazy loader (src/game/models.ts): the playroom loads every
// dino in the background at boot and keeps the loaded scenes pristine, so habitat clones are always
// complete assembled toys. Cloning one per creature is spread over frames (see pendingSpawns).

// ---- species tuning ----------------------------------------------------------------------
type Kind = "land" | "air" | "water" | "amphib";
type SpeciesCfg = {
    id: DinoId;
    kind: Kind;
    scale: number;
    homeX: number;
    homeZ: number;
    /** How close the child must get before the creature notices. */
    noticeR: number;
    /** Beyond this distance a follower gives up and wanders home. */
    leaveR: number;
    /** Preferred distance kept from the child. */
    followR: number;
    /** Never get closer than this to the camera. */
    minR: number;
    /** Distance at which the child can pet the creature. */
    petR: number;
    walkSpeed: number;
    followSpeed: number;
    stride: number;
    legAmp: number;
    bob: number;
    headAmp: number;
    tailAmp: number;
    /** Playful circling speed around the child while following (0 = stand and watch). */
    orbit: number;
    /** Collision radius on land. */
    bodyR: number;
    graze: number;
};

const CFG: Record<DinoId, SpeciesCfg> = {
    trike: {
        id: "trike", kind: "land", scale: 1.3, homeX: TRIKE_HOME_X, homeZ: TRIKE_HOME_Z,
        noticeR: 9.5, leaveR: 28, followR: 3.8, minR: 3.1, petR: 5.2,
        walkSpeed: 1.1, followSpeed: 2.95, stride: 2.3, legAmp: 0.3, bob: 0.05, headAmp: 0.16, tailAmp: 0.17,
        orbit: 0, bodyR: 0.95, graze: 0.2,
    },
    trex: {
        id: "trex", kind: "land", scale: 1.42, homeX: TREX_HOME_X, homeZ: TREX_HOME_Z,
        noticeR: 11.5, leaveR: 32, followR: 4.9, minR: 4.0, petR: 6.3,
        walkSpeed: 1.25, followSpeed: 3.35, stride: 2.6, legAmp: 0.34, bob: 0.07, headAmp: 0.2, tailAmp: 0.26,
        orbit: 0.72, bodyR: 1.05, graze: 0.05,
    },
    brachio: {
        id: "brachio", kind: "land", scale: 1.4, homeX: BRACHIO_HOME_X, homeZ: BRACHIO_HOME_Z,
        noticeR: 10.5, leaveR: 34, followR: 5.0, minR: 3.8, petR: 6.3,
        walkSpeed: 1.0, followSpeed: 2.45, stride: 1.6, legAmp: 0.27, bob: 0.05, headAmp: 0.14, tailAmp: 0.18,
        orbit: 0, bodyR: 1.05, graze: 0.3,
    },
    steg: {
        id: "steg", kind: "land", scale: 1.28, homeX: STEG_HOME_X, homeZ: STEG_HOME_Z,
        noticeR: 8.5, leaveR: 26, followR: 4.2, minR: 3.3, petR: 5.5,
        walkSpeed: 0.9, followSpeed: 2.55, stride: 1.95, legAmp: 0.25, bob: 0.045, headAmp: 0.14, tailAmp: 0.22,
        orbit: 0, bodyR: 1.0, graze: 0.12,
    },
    ptero: {
        id: "ptero", kind: "air", scale: 1.3, homeX: 5, homeZ: -12,
        noticeR: 10, leaveR: 44, followR: 4.8, minR: 4.0, petR: 7.8,
        walkSpeed: 5.2, followSpeed: 8.4, stride: 6.4, legAmp: 0.52, bob: 0.2, headAmp: 0.12, tailAmp: 0.3,
        orbit: 1.25, bodyR: 0, graze: 0,
    },
    sarc: {
        id: "sarc", kind: "amphib", scale: 1.3, homeX: SARC_HOME_X, homeZ: SARC_HOME_Z,
        noticeR: 10, leaveR: 30, followR: 3.8, minR: 3.0, petR: 5.2,
        walkSpeed: 1.0, followSpeed: 2.7, stride: 2.1, legAmp: 0.28, bob: 0.04, headAmp: 0.15, tailAmp: 0.3,
        orbit: 0.4, bodyR: 0.85, graze: 0.06,
    },
    mega: {
        id: "mega", kind: "water", scale: 1.5, homeX: LAKE_X, homeZ: LAKE_Z,
        noticeR: 26, leaveR: 42, followR: 5.0, minR: 3.6, petR: 6.5,
        walkSpeed: 2.5, followSpeed: 3.5, stride: 2.4, legAmp: 0.16, bob: 0.05, headAmp: 0.1, tailAmp: 0.44,
        orbit: 1.0, bodyR: 0, graze: 0,
    },
    // Ankylosaurus lives in the sunny east meadow near the forest edge.
    anky: {
        id: "anky", kind: "land", scale: 1.22, homeX: 16.5, homeZ: 13.5,
        noticeR: 9.5, leaveR: 28, followR: 4.1, minR: 3.3, petR: 5.4,
        walkSpeed: 0.85, followSpeed: 2.3, stride: 1.7, legAmp: 0.22, bob: 0.04, headAmp: 0.12, tailAmp: 0.2,
        orbit: 0, bodyR: 1.05, graze: 0.14,
    },
    // Parasaurolophus greets the child in the meadow on the way to the lake.
    para: {
        id: "para", kind: "land", scale: 1.3, homeX: 2.0, homeZ: 6.0,
        noticeR: 10, leaveR: 30, followR: 4.2, minR: 3.4, petR: 5.6,
        walkSpeed: 1.0, followSpeed: 2.75, stride: 2.3, legAmp: 0.3, bob: 0.06, headAmp: 0.22, tailAmp: 0.3,
        orbit: 0.35, bodyR: 0.95, graze: 0.24,
    },
};

const NOTICE_T = 1.25;
const HAPPY_T = 1.7;

type CState = "idle" | "notice" | "follow" | "happy" | "return" | "fetch";

class Creature {
    cfg: SpeciesCfg;
    id: DinoId;
    name: string;
    holder = new Group();
    rig: Object3D;
    head: Object3D;
    tail: Object3D;
    fl: Object3D;
    fr: Object3D;
    bl: Object3D;
    br: Object3D;
    x: number;
    z: number;
    y: number;
    yaw: number;
    state: CState = "idle";
    stateT = 0;
    t = 0;
    speed = 0;
    phase = 0;
    hop = 0;
    found = false;
    petNear = false;
    outlined = false;
    inWater = false;
    orbitA = 0;
    callT = 4;
    bank = 0;
    headYaw = 0;
    peeking = false;
    moveT = 0;
    petX = 0;
    petZ = 0;
    petBurstDone = false;
    grazeT = 0;
    fetchPhase = 0;

    constructor(cfg: SpeciesCfg, found: boolean) {
        this.cfg = cfg;
        this.id = cfg.id;
        this.name = speciesName(cfg.id);
        this.found = found;
        const proto = loadedDino(cfg.id);
        const model = proto !== undefined ? proto.scene.clone(true) : new Group();
        model.scale.set(cfg.scale, cfg.scale, cfg.scale);
        const allowShadows = qualityTier() > 0;
        model.traverse((o: Object3D) => {
            if (o instanceof Mesh) {
                o.castShadow = allowShadows;
                o.receiveShadow = allowShadows;
            }
        });
        const drv = model.getObjectByName("Screwdriver");
        if (drv !== undefined) {
            drv.visible = false;
        }
        const wr = model.getObjectByName("Wrench");
        if (wr !== undefined) {
            wr.visible = false;
        }
        this.holder.add(model);
        this.rig = need(model, "DinoRig");
        this.head = need(this.rig, "PartHead");
        this.tail = need(this.rig, "PartTail");
        this.fl = need(this.rig, "PartLegFL");
        this.fr = need(this.rig, "PartLegFR");
        this.bl = need(this.rig, "PartLegBL");
        this.br = need(this.rig, "PartLegBR");
        this.x = cfg.homeX;
        this.z = cfg.homeZ;
        this.y = groundH(cfg.homeX, cfg.homeZ);
        this.yaw = this.startYaw();
        this.orbitA = this.yaw + Math.PI;
        if (cfg.kind === "air") {
            this.y = Math.max(groundH(cfg.homeX, cfg.homeZ), WATER_Y) + 10.5;
        }
        if (cfg.kind === "water") {
            this.y = WATER_Y - 0.98 * cfg.scale;
        }
        if (cfg.kind === "amphib") {
            this.inWater = waterDepthAt(cfg.homeX, cfg.homeZ) > 0.15;
            if (this.inWater) {
                this.y = WATER_Y - 0.34 * cfg.scale;
            }
        }
        if (cfg.id === "trex") {
            this.peeking = true;
        }
        animate(this, 1 / 60, SPAWN_X, SPAWN_Z, 999, false);
    }

    startYaw(): number {
        const c = this.cfg;
        if (c.id === "trex") {
            // Head tucked behind the hero tree, tail peeking toward the meadow.
            return yawToFace(HERO_TREE_X - c.homeX, HERO_TREE_Z - c.homeZ);
        }
        if (c.id === "mega") {
            return yawToFace(-(c.homeZ - LAKE_Z), c.homeX - LAKE_X);
        }
        if (c.id === "ptero") {
            return yawToFace(0, 1);
        }
        return yawToFace(SPAWN_X - c.homeX, SPAWN_Z - c.homeZ);
    }

    /** Current head position in world space (for hearts and sounds). */
    topY(): number {
        return this.y + 1.1 * this.cfg.scale;
    }
}

function need(parent: Object3D, name: string): Object3D {
    const found = parent.getObjectByName(name);
    if (found === undefined) {
        throw new Error("Habitat model is missing node: " + name);
    }
    return found;
}

function speciesName(id: DinoId): string {
    for (const d of DINOS) {
        if (d.id === id) {
            return d.name;
        }
    }
    return id;
}

// ---- module state ------------------------------------------------------------------------
export const creatureEvents = {
    found: (id: DinoId, name: string): void => {},
};
export const creaturePetHandler = {
    pet: (id: DinoId): void => {},
};

export const creatureFeedHandler = {
    feed: (id: DinoId): void => {},
};

export const creatureBrushHandler = {
    brush: (id: DinoId): void => {},
};

const creatures: Creature[] = [];
let petAvailable = false;
const FETCH_BALL = { x: 0, z: 0 };
let fetcher: Creature | undefined = undefined;

function planDist(ax: number, az: number, bx: number, bz: number): number {
    const dx = ax - bx;
    const dz = az - bz;
    return Math.sqrt(dx * dx + dz * dz);
}

export function anyPetAvailable(): boolean {
    return petAvailable;
}

/** Id of the pet-able creature nearest the player right now (undefined when none is close). */
export function nearestPetId(): DinoId | undefined {
    let best: DinoId | undefined = undefined;
    let bestD = 1e9;
    for (const c of creatures) {
        if (!c.petNear) {
            continue;
        }
        const d = dist2(c.x, c.z, c.petX, c.petZ);
        if (d < bestD) {
            bestD = d;
            best = c.id;
        }
    }
    return best;
}

export type FetchCarry = { id: DinoId | undefined; hasBall: boolean; x: number; y: number; z: number };

/** Tells the chaser where the thrown ball landed. */
export function setFetchBall(x: number, z: number): void {
    FETCH_BALL.x = x;
    FETCH_BALL.z = z;
}

/** Picks the nearest follower that can chase a ball. */
export function startFetch(px: number, pz: number, playerInWater: boolean): DinoId | undefined {
    if (fetcher !== undefined) {
        return fetcher.id;
    }
    let best: Creature | undefined = undefined;
    let bestD = 1e9;
    for (const c of creatures) {
        if (c.state !== "follow" && c.state !== "happy") {
            continue;
        }
        if (c.cfg.kind === "water" && !playerInWater) {
            continue;
        }
        const d = planDist(c.x, c.z, px, pz);
        if (d < bestD) {
            bestD = d;
            best = c;
        }
    }
    if (best === undefined) {
        return undefined;
    }
    fetcher = best;
    best.state = "fetch";
    best.stateT = 0;
    best.fetchPhase = 0;
    return best.id;
}

export function anyFetchReady(playerInWater: boolean): boolean {
    for (const c of creatures) {
        if (c.state !== "follow" && c.state !== "happy") {
            continue;
        }
        if (c.cfg.kind === "water" && !playerInWater) {
            continue;
        }
        return true;
    }
    return false;
}

/** Where the ball is while a creature chases or carries it. */
export function fetchCarry(): FetchCarry {
    const c = fetcher;
    if (c === undefined) {
        return { id: undefined, hasBall: false, x: 0, y: 0, z: 0 };
    }
    const fx = Math.cos(c.yaw);
    const fz = -Math.sin(c.yaw);
    const front = c.cfg.bodyR * 0.85 + 0.55;
    let hy = c.y + 0.8 * c.cfg.scale;
    if (c.cfg.kind === "air") {
        hy = c.y + 0.05;
    }
    if (c.cfg.kind === "water") {
        hy = WATER_Y + 0.08;
    }
    return { id: c.id, hasBall: c.fetchPhase === 1, x: c.x + fx * front, y: hy, z: c.z + fz * front };
}

export function fetchActive(): DinoId | undefined {
    return fetcher === undefined ? undefined : fetcher.id;
}

function dropFetch(forced: boolean): void {
    if (fetcher !== undefined) {
        const c = fetcher;
        c.state = forced ? "follow" : "happy";
        c.stateT = 0;
        c.fetchPhase = 0;
        c.hop = forced ? 0 : 1;
    }
    fetcher = undefined;
}

/** A freshly fed dino does a happy munch wiggle and hearts. */
export function feedCreature(): DinoId | undefined {
    for (const c of creatures) {
        if (!c.petNear) {
            continue;
        }
        c.state = "happy";
        c.stateT = 0;
        c.petBurstDone = true;
        c.hop = 1;
        heartBurst(c.x, c.topY() + 0.2, c.z, 18, 1.2);
        creatureFeedHandler.feed(c.id);
        return c.id;
    }
    return undefined;
}

// Creatures waiting for their model clone; updateCreatures builds at most one per frame so a phone
// never has to clone all of them in a single frame.
const pendingSpawns: { cfg: SpeciesCfg; found: boolean }[] = [];

export function clearCreatures(): void {
    for (const c of creatures) {
        if (c.outlined) {
            c.outlined = false;
            renderer.outlines.remove(c.holder);
        }
        habRoot.remove(c.holder);
        c.holder.destroy();
    }
    creatures.length = 0;
    pendingSpawns.length = 0;
    spawnWaitFrames = 0;
    petAvailable = false;
    fetcher = undefined;
}

/** Queues one living toy per built dino; each appears over the next frames as its model is prepared. */
export function spawnCreatures(built: readonly DinoId[], foundIds: readonly DinoId[]): void {
    clearCreatures();
    for (const id of built) {
        let already = false;
        for (const f of foundIds) {
            if (f === id) {
                already = true;
            }
        }
        pendingSpawns.push({ cfg: CFG[id], found: already });
    }
}

export function creatureCount(): number {
    return creatures.length;
}

// ---- 3D glossy hearts & gold stars pool --------------------------------------------------
const HEART_N = 44;
type HeartBit = { obj: Object3D; vx: number; vy: number; vz: number; life: number; max: number; wob: number; base: number; spin: number };
const hearts: HeartBit[] = [];
let heartCursor = 0;
let heartsReady = false;

// Built on first use: the prop kit loads in the background when the habitat opens, so the pool is
// filled from the shared lazy loader instead of at module setup.
function ensureHearts(): void {
    if (heartsReady) {
        return;
    }
    const natureForHearts = loadedNature();
    if (natureForHearts === undefined) {
        return;
    }
    heartsReady = true;
    const heartProto = natureForHearts.scene.getObjectByName("HeartProp");
    const starProto = natureForHearts.scene.getObjectByName("StarProp");
    for (let i = 0; i < HEART_N; i++) {
        const src = i % 3 === 0 ? (starProto ?? heartProto) : (heartProto ?? starProto);
        const obj = src !== undefined ? src.clone(true) : new Group();
        obj.visible = false;
        habRoot.add(obj);
        hearts.push({ obj: obj, vx: 0, vy: 0, vz: 0, life: 0, max: 1, wob: 0, base: 1, spin: 2 });
    }
}

export function heartBurst(x: number, y: number, z: number, count: number, power: number = 1): void {
    ensureHearts();
    for (let i = 0; i < count; i++) {
        const b = hearts[heartCursor % HEART_N];
        heartCursor++;
        if (b === undefined) {
            continue;
        }
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * 0.35;
        b.obj.visible = true;
        b.obj.position.set(x + Math.cos(a) * r, y + Math.random() * 0.3, z + Math.sin(a) * r);
        b.obj.rotation.set(0, Math.random() * Math.PI * 2, 0);
        b.vx = Math.cos(a) * (0.35 + Math.random() * 0.5) * power;
        b.vy = (0.95 + Math.random() * 0.7) * power;
        b.vz = Math.sin(a) * (0.35 + Math.random() * 0.5) * power;
        b.max = 1.05 + Math.random() * 0.6;
        b.life = b.max;
        b.wob = Math.random() * 6;
        b.base = 0.68 + Math.random() * 0.55;
        b.spin = (Math.random() > 0.5 ? 1 : -1) * (2.2 + Math.random() * 2.4);
        b.obj.scale.set(b.base, b.base, b.base);
    }
}

function updateHearts(dt: number): void {
    for (const b of hearts) {
        if (b.life <= 0) {
            continue;
        }
        b.life -= dt;
        if (b.life <= 0) {
            b.obj.visible = false;
            continue;
        }
        b.vy -= 0.52 * dt;
        b.vx *= 1 - 0.9 * dt;
        b.vz *= 1 - 0.9 * dt;
        const p = b.obj.position;
        p.x += (b.vx + Math.sin(b.wob + b.life * 6) * 0.25) * dt;
        p.y += b.vy * dt;
        p.z += b.vz * dt;
        b.obj.rotation.y += b.spin * dt;
        const k = b.life / b.max;
        const pop = k > 0.86 ? (1 - k) / 0.14 : 1;
        const fade = k < 0.3 ? k / 0.3 : 1;
        const s = b.base * (0.45 + 0.55 * pop) * fade;
        b.obj.scale.set(s, s, s);
    }
}

// ---- math helpers ------------------------------------------------------------------------
function wrapPi(a: number): number {
    let x = a;
    while (x > Math.PI) {
        x -= Math.PI * 2;
    }
    while (x < -Math.PI) {
        x += Math.PI * 2;
    }
    return x;
}

function turnToward(cur: number, target: number, maxStep: number): number {
    const d = wrapPi(target - cur);
    if (d > maxStep) {
        return cur + maxStep;
    }
    if (d < -maxStep) {
        return cur - maxStep;
    }
    return target;
}

function dist2(ax: number, az: number, bx: number, bz: number): number {
    const dx = ax - bx;
    const dz = az - bz;
    return Math.sqrt(dx * dx + dz * dz);
}

function pitchFor(id: DinoId): number {
    if (id === "ptero") return 1.05;
    if (id === "sarc") return 0.92;
    if (id === "steg") return 1.02;
    if (id === "anky") return 0.94;
    if (id === "para") return 1.12;
    return 1 + (id === "trex" ? 0.06 : id === "brachio" ? 0.04 : 0);
}

// ---- movement ----------------------------------------------------------------------------
function moveLand(c: Creature, tx: number, tz: number, speed: number, turnRate: number, dt: number, allowWater: boolean): number {
    const ox = c.x;
    const oz = c.z;
    const dx = tx - c.x;
    const dz = tz - c.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < 0.05) {
        c.speed = 0;
        return 0;
    }
    const want = yawToFace(dx, dz);
    c.yaw = turnToward(c.yaw, want, turnRate * dt);
    const diff = Math.abs(wrapPi(want - c.yaw));
    const align = diff > 1.15 ? 0.12 : 0.3 + 0.7 * Math.cos(diff);
    const step = speed * align * dt;
    const nx = c.x + Math.cos(c.yaw) * step;
    const nz = c.z - Math.sin(c.yaw) * step;
    const p = resolveCollisions(nx, nz, c.cfg.bodyR);
    const depth = waterDepthAt(p.x, p.z);
    // Non-swimmers stop politely at the water's edge.
    if (!allowWater && depth > 0.06) {
        // Try sliding sideways along the shore toward the deeper part of the same side.
        c.speed = 0;
        return 0;
    }
    c.x = p.x;
    c.z = p.z;
    c.y = groundH(c.x, c.z);
    const moved = dist2(ox, oz, c.x, c.z);
    c.speed = dt > 0 ? moved / dt : 0;
    return moved;
}

function lakePointToward(px: number, pz: number, maxD: number): { x: number; z: number } {
    const dx = px - LAKE_X;
    const dz = pz - LAKE_Z;
    const ld = lakeD(px, pz);
    if (ld <= maxD) {
        return { x: px, z: pz };
    }
    let lo = 0.05;
    let hi = 1;
    for (let i = 0; i < 20; i++) {
        const mid = (lo + hi) * 0.5;
        if (lakeD(LAKE_X + dx * mid, LAKE_Z + dz * mid) > maxD) {
            hi = mid;
        } else {
            lo = mid;
        }
    }
    const k = lo;
    return { x: LAKE_X + dx * k, z: LAKE_Z + dz * k };
}

function moveMega(c: Creature, tx: number, tz: number, speed: number, turnRate: number, dt: number): number {
    const ox = c.x;
    const oz = c.z;
    const tp = lakePointToward(tx, tz, 0.84);
    const dx = tp.x - c.x;
    const dz = tp.z - c.z;
    if (dist2(ox, oz, tp.x, tp.z) < 0.15) {
        c.speed = 0;
        return 0;
    }
    const want = yawToFace(dx, dz);
    c.yaw = turnToward(c.yaw, want, turnRate * dt);
    const diff = Math.abs(wrapPi(want - c.yaw));
    const align = diff > 1.2 ? 0.2 : 0.35 + 0.65 * Math.cos(diff);
    const step = speed * align * dt;
    let nx = c.x + Math.cos(c.yaw) * step;
    let nz = c.z - Math.sin(c.yaw) * step;
    if (lakeD(nx, nz) > 0.9 || waterDepthAt(nx, nz) < 1.5) {
        const safe = lakePointToward(nx, nz, 0.86);
        nx = safe.x;
        nz = safe.z;
    }
    c.x = nx;
    c.z = nz;
    const bob = Math.sin(c.t * 1.7) * 0.05;
    c.y = WATER_Y - 0.98 * c.cfg.scale + bob;
    c.inWater = true;
    const moved = dist2(ox, oz, c.x, c.z);
    c.speed = dt > 0 ? moved / dt : 0;
    return moved;
}

// ---- per-species behaviour ---------------------------------------------------------------
function updateAir(c: Creature, dt: number, px: number, py: number, pz: number, dist: number): void {
    const cfg = c.cfg;
    let tx = c.x;
    let tz = c.z;
    let ty = c.y;
    let speed = cfg.walkSpeed;
    if (c.state === "idle" || c.state === "return") {
        // Lazy circle over the lake and meadow.
        c.orbitA += dt * (cfg.walkSpeed / 12);
        tx = cfg.homeX + Math.cos(c.orbitA) * 12;
        tz = cfg.homeZ - Math.sin(c.orbitA) * 12;
        ty = Math.max(groundH(tx, tz), WATER_Y) + 10.5 + Math.sin(c.t * 0.6) * 0.5;
        if (c.state === "return" && dist2(c.x, c.z, tx, tz) < 3) {
            c.state = "idle";
            c.stateT = 0;
        }
    } else if (c.state === "fetch") {
        if (c.fetchPhase === 0) {
            tx = FETCH_BALL.x;
            tz = FETCH_BALL.z;
            ty = Math.max(groundH(tx, tz), WATER_Y) + 1.15;
            speed = cfg.followSpeed * 1.3;
            if (planDist(c.x, c.z, tx, tz) < 1.9 && c.y - ty < 3.0) {
                c.fetchPhase = 1;
                c.stateT = 0;
                c.hop = 1;
            }
        } else {
            tx = px;
            tz = pz;
            ty = Math.max(groundH(px, pz), WATER_Y) + 3.4;
            speed = cfg.followSpeed;
            if (planDist(c.x, c.z, px, pz) < 3.4) {
                dropFetch(false);
                return;
            }
        }
    } else if (c.state === "follow" || c.state === "happy") {
        const hover = c.state === "happy" ? 3.6 : 4.2;
        if (dist > 12) {
            tx = px;
            tz = pz;
            speed = cfg.followSpeed;
        } else {
            c.orbitA += dt * cfg.orbit;
            tx = px + Math.cos(c.orbitA) * cfg.followR;
            tz = pz - Math.sin(c.orbitA) * cfg.followR;
            speed = cfg.walkSpeed * 0.95;
        }
        ty = Math.max(groundH(tx, tz), WATER_Y) + hover + Math.sin(c.t * 1.3) * 0.35;
    } else {
        return;
    }
    const dx = tx - c.x;
    const dz = tz - c.z;
    const want = dist2(tx, tz, c.x, c.z) > 0.01 ? yawToFace(dx, dz) : c.yaw;
    const prevYaw = c.yaw;
    c.yaw = turnToward(c.yaw, want, 2.3 * dt);
    const turnD = wrapPi(c.yaw - prevYaw) / Math.max(dt, 0.0001);
    c.bank += (Math.max(-0.55, Math.min(0.55, turnD * 0.22)) - c.bank) * Math.min(1, dt * 4);
    const step = speed * dt;
    c.x += Math.cos(c.yaw) * step;
    c.z -= Math.sin(c.yaw) * step;
    c.y += (ty - c.y) * Math.min(1, dt * 1.6);
    c.speed = speed;
    c.phase += dt * cfg.stride * (c.state === "follow" || c.state === "happy" ? 1.25 : 1);
}

function updateLand(c: Creature, dt: number, px: number, pz: number, dist: number): void {
    const cfg = c.cfg;
    if (c.state === "idle") {
        c.speed = 0;
        c.phase += dt * 0.6;
        return;
    }
    if (c.state === "return") {
        const d = dist2(c.x, c.z, cfg.homeX, cfg.homeZ);
        if (d < 1.6) {
            c.state = "idle";
            c.stateT = 0;
            c.speed = 0;
            c.yaw = c.startYaw();
            if (cfg.id === "trex") {
                c.peeking = true;
            }
            return;
        }
        moveLand(c, cfg.homeX, cfg.homeZ, cfg.walkSpeed * 1.35, 2.4, dt, false);
        c.phase += dt * cfg.stride * (0.7 + c.speed);
        return;
    }
    if (c.state === "fetch") {
        c.peeking = false;
        if (c.fetchPhase === 0) {
            moveLand(c, FETCH_BALL.x, FETCH_BALL.z, cfg.followSpeed * 1.5, 3.8, dt, false);
            if (planDist(c.x, c.z, FETCH_BALL.x, FETCH_BALL.z) < 0.9 + cfg.bodyR * 0.35) {
                c.fetchPhase = 1;
                c.stateT = 0;
                c.hop = 1;
            }
        } else {
            moveLand(c, px, pz, cfg.followSpeed * 1.15, 3.4, dt, false);
            if (planDist(c.x, c.z, px, pz) < Math.max(2.9, cfg.followR - 0.5)) {
                dropFetch(false);
                return;
            }
        }
        c.phase += dt * cfg.stride * (0.45 + c.speed * 0.75);
        return;
    }
    // notice / follow / happy all turn toward the child
    c.yaw = turnToward(c.yaw, yawToFace(px - c.x, pz - c.z), 3.1 * dt);
    if (c.state === "notice" || c.state === "happy") {
        c.speed = 0;
        c.phase += dt * 1.5;
        return;
    }
    // follow
    c.peeking = false;
    if (cfg.orbit > 0) {
        // Playful dog-style circling: trot around the child in bounding arcs with little pauses.
        const pause = 0.42 + 0.58 * (0.5 + 0.5 * Math.cos(c.t * 0.9 + 0.5));
        c.orbitA += dt * cfg.orbit * pause;
        const tx = px + Math.cos(c.orbitA) * cfg.followR;
        const tz = pz + Math.sin(c.orbitA) * cfg.followR;
        moveLand(c, tx, tz, cfg.followSpeed, 3.4, dt, false);
    } else {
        const dx = c.x - px;
        const dz = c.z - pz;
        const d = Math.max(0.0001, Math.sqrt(dx * dx + dz * dz));
        const tx = px + (dx / d) * cfg.followR;
        const tz = pz + (dz / d) * cfg.followR;
        if (dist > cfg.followR + 0.45) {
            moveLand(c, tx, tz, cfg.followSpeed, 3.0, dt, false);
        } else {
            c.speed = 0;
        }
    }
    // Hard floor on personal space: never crowd the camera.
    const ddx = c.x - px;
    const ddz = c.z - pz;
    const dd = Math.sqrt(ddx * ddx + ddz * ddz);
    if (dd < cfg.minR && dd > 0.001) {
        const k = cfg.minR / dd;
        const safe = resolveCollisions(px + ddx * k, pz + ddz * k, cfg.bodyR);
        if (waterDepthAt(safe.x, safe.z) < 0.05) {
            c.x = safe.x;
            c.z = safe.z;
            c.y = groundH(c.x, c.z);
        }
    }
    c.phase += dt * cfg.stride * (0.35 + c.speed * 0.75);
}

function updateSarc(c: Creature, dt: number, px: number, pz: number, dist: number): void {
    const cfg = c.cfg;
    if (c.state === "idle") {
        c.speed = 0;
        return;
    }
    if (c.state === "return") {
        const d = dist2(c.x, c.z, cfg.homeX, cfg.homeZ);
        if (d < 1.5) {
            c.state = "idle";
            c.stateT = 0;
            c.inWater = false;
            c.y = groundH(c.x, c.z);
            c.speed = 0;
            return;
        }
        moveLand(c, cfg.homeX, cfg.homeZ, cfg.walkSpeed * 1.3, 2.3, dt, true);
        settleSarc(c);
        c.phase += dt * (c.inWater ? 5 : cfg.stride * (0.6 + c.speed));
        return;
    }
    if (c.state === "fetch") {
        if (c.fetchPhase === 0) {
            moveLand(c, FETCH_BALL.x, FETCH_BALL.z, cfg.followSpeed * 1.35, 3.2, dt, true);
            if (planDist(c.x, c.z, FETCH_BALL.x, FETCH_BALL.z) < 1.0 + cfg.bodyR * 0.3) {
                c.fetchPhase = 1;
                c.stateT = 0;
                c.hop = 1;
            }
        } else {
            moveLand(c, px, pz, cfg.followSpeed * 1.1, 2.8, dt, true);
            if (planDist(c.x, c.z, px, pz) < Math.max(2.9, cfg.followR - 0.5)) {
                settleSarc(c);
                dropFetch(false);
                return;
            }
        }
        settleSarc(c);
        c.phase += dt * (c.inWater ? 5 : cfg.stride * (0.55 + c.speed * 0.8));
        return;
    }
    c.yaw = turnToward(c.yaw, yawToFace(px - c.x, pz - c.z), 2.8 * dt);
    if (c.state === "notice" || c.state === "happy") {
        c.speed = 0;
        c.phase += dt * (c.inWater ? 4 : 1.5);
        settleSarc(c);
        return;
    }
    // follow: stay in the lake near the child (lurking at the nearest shore point).
    const target = lakePointToward(px, pz, 0.76);
    // Swim past, but keep a polite ring of space around the swimmer.
    let tx = target.x;
    let tz = target.z;
    if (c.inWater && dist < cfg.minR) {
        tx = c.x + (c.x - px);
        tz = c.z + (c.z - pz);
    }
    c.speed = 0;
    moveLand(c, tx, tz, c.inWater ? cfg.followSpeed : cfg.walkSpeed * 1.25, 2.6, dt, true);
    settleSarc(c);
    c.phase += dt * (c.inWater ? 4.6 : cfg.stride * (0.5 + c.speed * 0.8));
}

function settleSarc(c: Creature): void {
    const depth = waterDepthAt(c.x, c.z);
    if (depth > 0.2) {
        c.inWater = true;
        c.y = WATER_Y - 0.36 * c.cfg.scale + Math.sin(c.t * 2.2) * 0.03;
    } else {
        c.inWater = false;
        c.y = groundH(c.x, c.z);
    }
}

// ---- creature mood machine ---------------------------------------------------------------
function think(c: Creature, dt: number, px: number, py: number, pz: number, playerInWater: boolean, playerFeet: number): void {
    const cfg = c.cfg;
    const dist = dist2(c.x, c.z, px, pz);
    c.stateT += dt;
    switch (c.state) {
    case "idle":
        if (canNotice(c, dt, px, pz, dist, playerInWater)) {
            startNotice(c, px, pz);
        }
        break;
    case "notice":
        if (c.stateT >= NOTICE_T) {
            c.state = "follow";
            c.stateT = 0;
            c.callT = 3.2;
            c.orbitA = yawToFace(c.x - px, c.z - pz);
            if (cfg.id === "trex") {
                c.orbitA = yawToFace(px - c.x, pz - c.z) + 0.9;
            }
        }
        break;
    case "follow":
        if (dist > cfg.leaveR) {
            c.state = "return";
            c.stateT = 0;
        }
        break;
    case "happy":
        if (c.stateT >= HAPPY_T) {
            c.state = "follow";
            c.stateT = 0;
            c.orbitA = yawToFace(c.x - px, c.z - pz);
        }
        break;
    case "fetch":
        if (c.stateT > 10 || (c.fetchPhase === 0 && c.cfg.kind === "land" && waterDepthAt(FETCH_BALL.x, FETCH_BALL.z) > 0.22)) {
            dropFetch(true);
        }
        break;
    case "return":
        if (dist < cfg.noticeR * 0.85 && c.cfg.kind !== "water") {
            startNotice(c, px, pz);
        }
        break;
    }
    void py;
    void playerFeet;

    // Periodic creature voice.
    c.callT -= dt;
    if (c.callT <= 0) {
        const nostalgic = c.state === "idle" && c.peeking && dist < 26;
        const vol = c.state === "follow" || c.state === "idle" ? 0.55 : 0.7;
        creatureCall(c.id, vol, pitchFor(c.id) * (0.94 + Math.random() * 0.12), c.x, c.topY(), c.z);
        c.callT = c.state === "follow" ? 5.2 + Math.random() * 3.5 : notableDelay(nostalgic);
    }
}

function notableDelay(short: boolean): number {
    return short ? 5.5 + Math.random() * 3 : 9 + Math.random() * 7;
}

function canNotice(c: Creature, dt: number, px: number, pz: number, dist: number, playerInWater: boolean): boolean {
    const cfg = c.cfg;
    if (cfg.kind === "water") {
        // The Megalodon comes alive when the child is in the lake.
        if (playerInWater && lakeD(px, pz) < 1.02) {
            return true;
        }
        return false;
    }
    if (cfg.kind === "air") {
        return dist < cfg.noticeR;
    }
    if (cfg.id === "trex" && c.peeking) {
        // Curious peek-out cycle keeps it alive behind the tree.
        return dist < cfg.noticeR;
    }
    void dt;
    return dist < cfg.noticeR;
}

function startNotice(c: Creature, px: number, pz: number): void {
    const cfg = c.cfg;
    c.state = "notice";
    c.stateT = 0;
    c.hop = 0;
    c.callT = 4.5 + Math.random() * 2;
    c.yaw = turnToward(c.yaw, yawToFace(px - c.x, pz - c.z), cfg.kind === "air" ? 1.2 : 1.0);
    c.peeking = false;
    creatureCall(c.id, 0.8, pitchFor(c.id), c.x, c.topY(), c.z);
    const top = c.topY();
    heartBurst(c.x, top + 0.25, c.z, 6, 0.9);
    if (cfg.id === "mega" || cfg.id === "sarc") {
        habSfx("splash", 0.55, 1.0, c.x, WATER_Y, c.z);
        spawnRipple(c.x, c.z, 3.8);
    } else {
        habSfx("hop", 0.4, 1.15, c.x, c.y, c.z);
    }
    if (!c.found) {
        c.found = true;
        creatureEvents.found(c.id, c.name);
    }
}

/** Called by the pet button: pets the nearest pettable creature. Returns its id or undefined. */
export function petCreature(): DinoId | undefined {
    let best: Creature | undefined = undefined;
    let bestD = 1e9;
    for (const c of creatures) {
        if (!c.petNear) {
            continue;
        }
        const d = dist2(c.x, c.z, c.petX, c.petZ);
        if (d < bestD) {
            bestD = d;
            best = c;
        }
    }
    if (best === undefined) {
        return undefined;
    }
    best.state = "happy";
    best.stateT = 0;
    const top = best.topY();
    heartBurst(best.x, top + 0.35, best.z, 14, 1.25);
    habSfx("hop", 0.5, 1.25, best.x, best.y, best.z);
    creatureCall(best.id, 0.7, pitchFor(best.id) * 1.12, best.x, top, best.z);
    creaturePetHandler.pet(best.id);
    return best.id;
}

/** Brush action: gently brushes the nearest pettable dino (happy wiggle + hearts). Returns its id or undefined. */
export function brushCreature(): DinoId | undefined {
    let best: Creature | undefined = undefined;
    let bestD = 1e9;
    for (const c of creatures) {
        if (!c.petNear) {
            continue;
        }
        const d = dist2(c.x, c.z, c.petX, c.petZ);
        if (d < bestD) {
            bestD = d;
            best = c;
        }
    }
    if (best === undefined) {
        return undefined;
    }
    best.state = "happy";
    best.stateT = 0;
    best.hop = 1;
    const top = best.topY();
    heartBurst(best.x, top + 0.3, best.z, 8, 0.95);
    habSfx("hop", 0.42, 1.5, best.x, best.y, best.z);
    creatureCall(best.id, 0.5, pitchFor(best.id) * 1.18, best.x, top, best.z);
    creatureBrushHandler.brush(best.id);
    return best.id;
}

// ---- master update -----------------------------------------------------------------------
let spawnWaitFrames = 0;

export function updateCreatures(dt: number, px: number, py: number, pz: number, playerInWater: boolean, playerFeet: number): void {
    if (pendingSpawns.length > 0) {
        // Cloning a whole toy dino is the heaviest step of Explore; on phones leave a few frames
        // between creatures so the frame stays responsive while they wake up.
        if (spawnWaitFrames > 0) {
            spawnWaitFrames -= 1;
        } else {
            const next = pendingSpawns[0];
            if (next !== undefined && loadedDino(next.cfg.id) !== undefined) {
                pendingSpawns.shift();
                const born = new Creature(next.cfg, next.found);
                creatures.push(born);
                habRoot.add(born.holder);
                spawnWaitFrames = qualityTier() === 0 ? 4 : 0;
            }
        }
    }
    let anyPet = false;
    for (const c of creatures) {
        c.t += dt;
        think(c, dt, px, py, pz, playerInWater, playerFeet);
        const dist = dist2(c.x, c.z, px, pz);
        if (c.cfg.kind === "air") {
            updateAir(c, dt, px, py, pz, dist);
        } else if (c.cfg.kind === "water") {
            if (c.state === "idle") {
                // Slow patrol loop inside the lake, dorsal fin slicing the surface.
                c.orbitA += dt * c.cfg.walkSpeed * 0.36;
                const tx = LAKE_X + Math.cos(c.orbitA) * 11.5;
                const tz = LAKE_Z + Math.sin(c.orbitA) * 9.5;
                moveMega(c, tx, tz, c.cfg.walkSpeed, 2.0, dt);
                c.phase += dt * c.cfg.stride * 1.6;
            } else if (c.state === "return") {
                c.orbitA += dt * 0.4;
                const tx = LAKE_X + Math.cos(c.orbitA) * 11.5;
                const tz = LAKE_Z + Math.sin(c.orbitA) * 9.5;
                moveMega(c, tx, tz, c.cfg.followSpeed * 0.8, 2.2, dt);
                if (dist2(c.x, c.z, tx, tz) < 2.5) {
                    c.state = "idle";
                    c.stateT = 0;
                }
            } else if (c.state === "fetch") {
                if (c.fetchPhase === 0) {
                    moveMega(c, FETCH_BALL.x, FETCH_BALL.z, c.cfg.followSpeed * 1.35, 2.8, dt);
                    if (planDist(c.x, c.z, FETCH_BALL.x, FETCH_BALL.z) < 1.35 + c.cfg.bodyR * 0.3) {
                        c.fetchPhase = 1;
                        c.stateT = 0;
                        c.hop = 1;
                    }
                } else {
                    moveMega(c, px, pz, c.cfg.followSpeed * 1.15, 2.8, dt);
                    if (planDist(c.x, c.z, px, pz) < 3.0) {
                        dropFetch(false);
                    }
                }
                c.phase += dt * c.cfg.stride * (1.5 + c.speed * 0.5);
            } else if (c.state === "follow" || c.state === "happy") {
                const pause = c.state === "happy" ? 0.2 : 0.5 + 0.5 * (0.5 + 0.5 * Math.cos(c.t * 0.8));
                c.orbitA += dt * c.cfg.orbit * (c.state === "happy" ? 2.2 : pause);
                const tx = px + Math.cos(c.orbitA) * c.cfg.followR;
                const tz = pz - Math.sin(c.orbitA) * c.cfg.followR;
                moveMega(c, tx, tz, c.state === "happy" ? c.cfg.followSpeed * 1.2 : c.cfg.followSpeed, 2.8, dt);
                const dd = dist2(c.x, c.z, px, pz);
                if (dd < c.cfg.minR && dd > 0.001) {
                    const k = c.cfg.minR / dd;
                    const safe = lakePointToward(px + (c.x - px) * k, pz + (c.z - pz) * k, 0.9);
                    c.x = safe.x;
                    c.z = safe.z;
                }
                c.phase += dt * c.cfg.stride * (1.5 + c.speed * 0.5);
            } else {
                // notice hop
                c.y = WATER_Y - 0.98 * c.cfg.scale + Math.max(0, Math.sin(Math.min(1, c.stateT / 0.7) * Math.PI)) * 0.45;
                c.phase += dt * c.cfg.stride;
            }
            if (c.state !== "notice") {
                c.y = WATER_Y - 0.98 * c.cfg.scale + Math.sin(c.t * 1.7) * 0.05;
            }
        } else if (c.cfg.kind === "amphib") {
            updateSarc(c, dt, px, pz, dist);
        } else {
            updateLand(c, dt, px, pz, dist);
        }

        // Petting availability.
        const d2 = dist2(c.x, c.z, px, pz);
        let canPet = false;
        if (c.state === "follow" || c.state === "idle") {
            if (c.cfg.kind === "air") {
                canPet = d2 < c.cfg.petR;
            } else if (c.cfg.kind === "water") {
                canPet = d2 < c.cfg.petR && playerInWater;
            } else {
                canPet = d2 < c.cfg.petR;
            }
        }
        c.petNear = canPet;
        c.petX = px;
        c.petZ = pz;
        if (canPet) {
            anyPet = true;
        }
        // A warm golden outline (renderer.outlines) marks the dino your child can pet or feed right now.
        // Desktop tiers only: phones skip the extra outline pass.
        const wantOutline = canPet && qualityTier() > 0;
        if (wantOutline !== c.outlined) {
            c.outlined = wantOutline;
            if (wantOutline) {
                renderer.outlines.add(c.holder, { color: 0xffc93c, width: 2, depthTest: false });
            } else {
                renderer.outlines.remove(c.holder);
            }
        }

        // Happy petting burst midway.
        if (c.state === "happy" && c.petBurstDone === false && c.stateT > 0.45) {
            c.petBurstDone = true;
            heartBurst(c.x, c.topY() + 0.2, c.z, 8, 1.0);
        }
        if (c.state !== "happy") {
            c.petBurstDone = false;
        }

        // Gentle surface ripple rings behind swimming creatures
        if (c.inWater && c.speed > 0.35) {
            c.moveT -= dt;
            if (c.moveT <= 0) {
                spawnRipple(c.x, c.z, c.cfg.id === "mega" ? 3.2 : 2.3);
                c.moveT = 0.55;
            }
        }

        animate(c, dt, px, pz, dist, playerInWater);
    }
    petAvailable = anyPet;
    updateHearts(dt);
}

// ---- procedural animation ----------------------------------------------------------------
function animate(c: Creature, dt: number, px: number, pz: number, dist: number, playerInWater: boolean): void {
    const cfg = c.cfg;
    c.holder.position.set(c.x, c.y, c.z);
    c.holder.rotation.y = c.yaw;

    c.rig.position.set(0, 0, 0);
    c.rig.rotation.set(0, 0, 0);
    const breath = 1 + 0.012 * Math.sin(c.t * 1.7);
    c.rig.scale.set(1, breath, 1);

    c.head.rotation.set(0, 0, 0);
    c.tail.rotation.set(0, 0, 0);
    c.fl.rotation.set(0, 0, 0);
    c.fr.rotation.set(0, 0, 0);
    c.bl.rotation.set(0, 0, 0);
    c.br.rotation.set(0, 0, 0);

    const moving = c.speed > 0.15;
    const s = Math.sin(c.phase);
    let hop = 0;
    if (c.state === "notice") {
        const u = Math.min(1, c.stateT / 0.62);
        hop = Math.sin(u * Math.PI) * (cfg.kind === "air" ? 0.5 : 0.3) * Math.sqrt(cfg.scale);
    } else if (c.state === "happy") {
        const bounce = Math.abs(Math.sin(c.stateT * 9));
        hop = bounce * 0.22 * Math.sqrt(cfg.scale);
    }

    if (cfg.kind === "air") {
        // Pterodactyl: powerful symmetrical wingbeats, banking turns, and both hind feet trailing back.
        const happyBoost = c.state === "happy" ? 1.28 : 1;
        const flap = Math.sin(c.phase * happyBoost);
        const glide = c.state === "follow" && dist > 10 ? 0.28 : 1;
        const amp = (cfg.legAmp + 0.08) * glide;
        c.fl.rotation.x = -(0.14 + flap * amp);
        c.fr.rotation.x = 0.14 + flap * amp;
        c.fl.rotation.z = -0.05 + Math.cos(c.phase * happyBoost) * 0.09 * glide;
        c.fr.rotation.z = -0.05 + Math.cos(c.phase * happyBoost) * 0.09 * glide;
        // Both little hind legs trail gracefully backward together (never opposite splits!)
        c.bl.rotation.z = -0.46 + Math.sin(c.t * 2.3) * 0.1;
        c.br.rotation.z = -0.46 + Math.sin(c.t * 2.3 + 0.7) * 0.1;
        c.rig.rotation.z = -0.04 + Math.sin(c.phase * 2) * 0.03 + (moving ? 0.05 : 0);
        c.rig.rotation.x = -c.bank;
        c.rig.position.y = Math.sin(c.phase * 2 + 0.6) * cfg.bob * 0.45 + hop * 0.5;
        c.rig.rotation.y = Math.sin(c.phase + 0.5) * 0.04;
        c.tail.rotation.y = Math.sin(c.t * 2.4 + c.phase * 0.5) * cfg.tailAmp;
        c.tail.rotation.z = Math.sin(c.t * 1.9) * 0.1;
    } else if (cfg.kind === "water") {
        // Megalodon: smooth S-curve shark swim (head, torso, crescent tail in traveling wave + fin sway).
        const sw = Math.sin(c.phase * 1.35);
        c.tail.rotation.y = sw * cfg.tailAmp;
        c.rig.rotation.y = Math.sin(c.phase * 1.35 - 0.85) * 0.08;
        c.head.rotation.y = -Math.sin(c.phase * 1.35 - 1.55) * 0.09;
        c.rig.rotation.z = Math.sin(c.phase * 1.35 + 0.4) * 0.035 + hop * 0.3;
        c.rig.rotation.x = Math.sin(c.t * 1.3) * 0.05 + (c.state === "happy" ? Math.sin(c.stateT * 6.5) * 0.24 : 0);
        const finWave = Math.sin(c.t * 2.3) * cfg.legAmp;
        c.fl.rotation.x = -(0.12 + finWave);
        c.fr.rotation.x = 0.12 + finWave;
        c.fl.rotation.z = Math.sin(c.t * 1.8) * 0.07;
        c.fr.rotation.z = Math.sin(c.t * 1.8) * 0.07;
        c.bl.rotation.x = -Math.sin(c.t * 2.6 + 0.6) * cfg.legAmp * 0.7;
        c.br.rotation.x = Math.sin(c.t * 2.6 + 0.6) * cfg.legAmp * 0.7;
        c.rig.position.y = hop * 0.35;
    } else if (cfg.kind === "amphib") {
        // Sarcosuchus: planted basking idle, sprawled alternating land waddle, tucked paddling swim.
        const inW = c.inWater;
        if (inW) {
            const pad = Math.sin(c.phase * 1.1) * 0.22;
            c.fl.rotation.z = -0.38 + pad;
            c.fr.rotation.z = -0.38 - pad;
            c.bl.rotation.z = -0.44 - pad;
            c.br.rotation.z = -0.44 + pad;
            c.fl.rotation.y = -0.24;
            c.fr.rotation.y = 0.24;
            c.bl.rotation.y = -0.22;
            c.br.rotation.y = 0.22;
            c.tail.rotation.y = Math.sin(c.phase * 0.95 + 0.4) * cfg.tailAmp * 1.15;
            c.rig.rotation.y = Math.sin(c.phase * 0.95) * 0.1;
            c.rig.position.y = hop * 0.3;
        } else {
            const amp = moving ? cfg.legAmp : (c.state === "notice" || c.state === "happy" ? 0.14 : 0);
            c.fl.rotation.z = s * amp;
            c.br.rotation.z = s * amp;
            c.fr.rotation.z = -s * amp;
            c.bl.rotation.z = -s * amp;
            c.fl.rotation.y = -0.18 - s * amp * 0.3;
            c.fr.rotation.y = 0.18 + s * amp * 0.3;
            c.bl.rotation.y = -0.14 + s * amp * 0.25;
            c.br.rotation.y = 0.14 - s * amp * 0.25;
            c.tail.rotation.y = Math.sin(c.phase * 0.7 + c.t * 1.15) * cfg.tailAmp * (moving ? 0.85 : 0.45);
            c.rig.rotation.y = moving ? Math.sin(c.phase * 0.5) * 0.065 : 0;
            c.rig.position.y = (moving ? (1 - Math.cos(c.phase * 2)) * 0.5 * cfg.bob : 0) + hop * 0.6;
        }
        c.head.rotation.z = (inW ? 0.1 : 0.03) + Math.sin(c.t * 1.1) * 0.03;
    } else {
        // Land walkers (Triceratops, T-Rex, Brachiosaurus, Stegosaurus): feet planted cleanly when still.
        const gAmp = moving ? cfg.legAmp : (c.state === "notice" || c.state === "happy" ? cfg.legAmp * 0.22 : 0);
        const armScale = cfg.id === "trex" ? 0.6 : cfg.id === "para" ? 0.72 : 1;
        c.fl.rotation.z = s * gAmp * armScale;
        c.br.rotation.z = s * gAmp;
        c.fr.rotation.z = -s * gAmp * armScale;
        c.bl.rotation.z = -s * gAmp;
        c.rig.rotation.x = moving ? s * 0.038 : Math.sin(c.t * 1.3) * 0.008;
        c.rig.position.y = (moving ? (1 - Math.cos(c.phase * 2)) * 0.5 * cfg.bob : 0.01 * Math.sin(c.t * 2.0)) + hop * 0.6;
        // T-Rex: playful bounding arcs while circling, calm arms while hiding and excited wiggle when playful.
        if (cfg.id === "trex") {
            const activeArms = c.state !== "idle";
            const armWig = activeArms ? 0.24 : 0.07;
            const armFreq = activeArms ? 5.6 : 2.1;
            c.rig.rotation.z = moving && c.state === "follow" ? Math.sin(c.phase * 2) * 0.05 : 0;
            c.rig.position.y += moving && c.state === "follow" ? Math.abs(s) * 0.09 : 0;
            c.fl.rotation.z = (activeArms ? 0.32 : 0.16) + Math.sin(c.t * armFreq) * armWig;
            c.fr.rotation.z = (activeArms ? 0.32 : 0.16) + Math.sin(c.t * armFreq + 0.9) * armWig;
            c.fl.rotation.y = -0.18;
            c.fr.rotation.y = 0.18;
        }
        // Idle grazing: slow dips of the head, more pronounced for long-necked Brachiosaurus.
        const wantGraze = !moving && (c.state === "idle" || c.state === "follow") ? 1 : 0;
        c.grazeT += (wantGraze - c.grazeT) * Math.min(1, dt * 2.2);
        const dip = c.grazeT * cfg.graze * (0.55 + 0.45 * Math.sin(c.t * 0.75 + c.phase * 0.1));
        c.head.rotation.z = dip * -1 + Math.sin(c.phase * 2) * (moving ? 0.05 : 0.025);
        c.tail.rotation.y = Math.sin(c.phase * 0.9 + c.t * 1.25) * cfg.tailAmp * (moving ? 1 : 0.55);
        c.tail.rotation.z = Math.sin(c.phase * 2 + 0.5) * 0.05 * (moving ? 0.6 : 1);
        c.tail.rotation.x = 0;
    }

    if (c.state === "happy") {
        c.tail.rotation.y += Math.sin(c.stateT * 16) * cfg.tailAmp * 1.1;
    }

    // Look at the child: head turns toward them when close, with a curious tilt on notice.
    const close = dist < 13;
    const wantYaw = close ? Math.max(-0.62, Math.min(0.62, wrapPi(yawToFace(px - c.x, pz - c.z) - c.yaw))) : 0;
    c.headYaw += (wantYaw - c.headYaw) * Math.min(1, dt * 3.2);
    c.head.rotation.y += c.headYaw * 0.8;
    if (c.state === "notice") {
        c.head.rotation.x = Math.sin(c.stateT * 11) * 0.12;
    } else if (c.state === "follow" || c.state === "happy") {
        c.head.rotation.x += (cfg.id === "trex" ? 0.03 : 0) + Math.sin(c.t * 1.9 + 0.4) * 0.025;
    }

}

// ---- debug -------------------------------------------------------------------------------
export type CreatureDebug = {
    id: DinoId;
    kind: string;
    state: CState;
    x: number;
    y: number;
    z: number;
    dist: number;
    found: boolean;
    petNear: boolean;
    inWater: boolean;
    speed: number;
};

export function debugCreatures(px: number, pz: number): CreatureDebug[] {
    const out: CreatureDebug[] = [];
    for (const c of creatures) {
        out.push({
            id: c.id,
            kind: c.cfg.kind,
            state: c.state,
            x: c.x,
            y: c.y,
            z: c.z,
            dist: dist2(c.x, c.z, px, pz),
            found: c.found,
            petNear: c.petNear,
            inWater: c.inWater,
            speed: c.speed,
        });
    }
    return out;
}
