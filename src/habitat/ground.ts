// Shape of the open-world habitat: analytic terrain height, lake bowl, footpaths, and deterministic
// placement of trees, plants, rocks, landmarks, underwater reef, and clouds. Pure math + data
// (no Three objects) so terrain, water depth, prop spawning, creature homes and tests all agree.

export const WORLD_R = 74;
export const WATER_Y = 0.5;
export const LAKE_X = -16;
export const LAKE_Z = -16;
export const LAKE_RX = 25;
export const LAKE_RZ = 21;
export const FOREST_X = 28;
export const FOREST_Z = -19;
export const FOREST_R = 15.5;
export const SPAWN_X = 2;
export const SPAWN_Z = 18;
export const SPAWN_YAW = 1.22;
/** The tree the T-Rex hides behind on the forest edge facing the meadow. */
export const HERO_TREE_X = 19.5;
export const HERO_TREE_Z = -6.0;
export const TREX_HOME_X = 20.9;
export const TREX_HOME_Z = -4.6;
export const TRIKE_HOME_X = 9.5;
export const TRIKE_HOME_Z = 3.5;
export const STEG_HOME_X = -9.0;
export const STEG_HOME_Z = 9.0;
/** Dino Home meadow: a cozy nesting glade a short walk to the right of the spawn path. */
export const HOME_X = 13.0;
export const HOME_Z = 16.0;
const HOME_CLEAR = 4.4;
const NEST_RING = 2.05;

/** Fixed nest spot around the Dino Home meadow (one per shelf slot) with the nest turned toward the middle. */
export function nestSpot(index: number): { x: number; z: number; ry: number } {
    const entranceAng = Math.atan2(SPAWN_Z - HOME_Z, SPAWN_X - HOME_X);
    const a = entranceAng + Math.PI + (index - 4) * 0.6545;
    const x = HOME_X + Math.cos(a) * NEST_RING;
    const z = HOME_Z + Math.sin(a) * NEST_RING;
    return { x: x, z: z, ry: yawToFace(HOME_X - x, HOME_Z - z) };
}

function clamp01(t: number): number {
    return t < 0 ? 0 : t > 1 ? 1 : t;
}

/** Smooth 0..1 ramp between e0 and e1 (e0 may be larger than e1). */
export function smoothRamp(e0: number, e1: number, x: number): number {
    const t = clamp01((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
}

/** Normalized elliptical distance from the lake centre (less than 1 is inside the lake bowl). */
export function lakeD(x: number, z: number): number {
    const dx = (x - LAKE_X) / LAKE_RX;
    const dz = (z - LAKE_Z) / LAKE_RZ;
    const d = Math.sqrt(dx * dx + dz * dz);
    const a = Math.atan2(dz, dx);
    const wob = 0.05 * Math.sin(a * 3 + 0.7) + 0.03 * Math.sin(a * 5 - 1.1);
    return d + wob * smoothRamp(0.25, 0.9, d);
}

/** Ground height in metres at world (x, z). */
export function groundH(x: number, z: number): number {
    const rolling = 0.55 * Math.sin(x * 0.085 + 1.7) * Math.cos(z * 0.07 - 0.6) + 0.4 * Math.sin((x + z) * 0.06 + 0.3) + 0.22 * Math.cos((x * 0.5 - z) * 0.1);
    let h = 1.9 + rolling;

    // Soft mound under the forest grove and a gentler rise under the meadow.
    const fx = x - FOREST_X;
    const fz = z - FOREST_Z;
    const fd = Math.sqrt(fx * fx + fz * fz);
    h += 0.9 * smoothRamp(FOREST_R + 3, FOREST_R - 9, fd);

    // Lake bowl: under water level in the middle, sloping shore all around.
    const d = lakeD(x, z);
    h -= 6.8 * smoothRamp(1.14, 0.32, d);

    // Ring of grassy hills around the valley rim, then a tall closed wall.
    const r = Math.sqrt(x * x + z * z);
    const ang = Math.atan2(z, x);
    const rim = 11.5 * (0.82 + 0.18 * Math.sin(ang * 5 + 0.4));
    h += rim * smoothRamp(56, 76, r);
    h += 9 * smoothRamp(71, 78, r);
    return h;
}

export function waterDepthAt(x: number, z: number): number {
    return WATER_Y - groundH(x, z);
}

/** Distance from point (px, pz) to segment (ax, az)-(bx, bz). */
function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
    const abx = bx - ax;
    const abz = bz - az;
    const len2 = abx * abx + abz * abz;
    const t = len2 > 0.0001 ? clamp01(((px - ax) * abx + (pz - az) * abz) / len2) : 0;
    const dx = px - (ax + abx * t);
    const dz = pz - (az + abz * t);
    return Math.sqrt(dx * dx + dz * dz);
}

/** Distance in metres to the winding meadow footpath network (matches terrain.frag.glsl). */
export function pathDist(x: number, z: number): number {
    let d = 99;
    d = Math.min(d, segDist(x, z, 2.0, 17.5, 4.2, 11.8));
    d = Math.min(d, segDist(x, z, 4.2, 11.8, 10.5, 5.2));
    d = Math.min(d, segDist(x, z, 10.5, 5.2, 16.2, -1.8));
    d = Math.min(d, segDist(x, z, 16.2, -1.8, 21.5, -8.5));
    d = Math.min(d, segDist(x, z, 21.5, -8.5, 26.5, -13.5));
    d = Math.min(d, segDist(x, z, 4.2, 11.8, -1.4, 8.6));
    d = Math.min(d, segDist(x, z, -1.4, 8.6, -6.5, 5.2));
    return d;
}

/** Yaw (rotation around +Y) that turns a model's +X forward axis toward world (dx, dz). */
export function yawToFace(dx: number, dz: number): number {
    if (Math.abs(dx) + Math.abs(dz) < 0.00001) {
        return 0;
    }
    return Math.atan2(-dz, dx);
}

/** Friendly name of the place at (x, z), used for photo captions in the Dino Book. */
export function placeNameAt(x: number, z: number): string {
    const d = lakeD(x, z);
    if (d < 1.02 && waterDepthAt(x, z) > 0.9) {
        return "Deep Lake";
    }
    if (d < 1.2) {
        return "Lake Shore";
    }
    const fdx = x - FOREST_X;
    const fdz = z - FOREST_Z;
    if (Math.sqrt(fdx * fdx + fdz * fdz) < FOREST_R + 5) {
        return "Forest Glade";
    }
    const r = Math.sqrt(x * x + z * z);
    if (r > 50) {
        return "Green Hills";
    }
    return "Sunny Meadow";
}

/** Walks outward from the lake centre along an angle until ground reaches targetH. */
export function findShore(angle: number, targetH: number): { x: number; z: number } {
    const cx = Math.cos(angle);
    const cz = Math.sin(angle);
    for (let t = 0; t < 40; t += 0.25) {
        const x = LAKE_X + cx * t;
        const z = LAKE_Z + cz * t;
        if (groundH(x, z) >= targetH) {
            return { x: x, z: z };
        }
    }
    return { x: LAKE_X + cx * 24, z: LAKE_Z + cz * 24 };
}

// Shore anchor toward the spawn side of the lake (where the Sarcosuchus basks).
const SARC_SHORE = findShore(0.9, WATER_Y + 0.18);
export const SARC_HOME_X = SARC_SHORE.x;
export const SARC_HOME_Z = SARC_SHORE.z;
// Calm lakeshore past the west side (where the Brachiosaurus browses).
const BRACHIO_SHORE = findShore(3.25, 2.1);
export const BRACHIO_HOME_X = BRACHIO_SHORE.x;
export const BRACHIO_HOME_Z = BRACHIO_SHORE.z;
// Wooden lakeside dock anchor at the end of the lake path.
const DOCK_SHORE = findShore(1.16, WATER_Y - 0.12);
export const DOCK_X = DOCK_SHORE.x;
export const DOCK_Z = DOCK_SHORE.z;

// ---------------------------------------------------------------------------
// Prop layout
// ---------------------------------------------------------------------------

export type PropSpot = {
    kind: string;
    x: number;
    z: number;
    /** Uniform scale. */
    s: number;
    /** Yaw in radians. */
    ry: number;
    /** Absolute Y override; NaN means "sit on the ground". */
    y: number;
    /** Collision radius in metres at scale 1 (0 = walk-through). */
    collide: number;
};

let seed = 20260611;
function rnd(): number {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
}
function rr(a: number, b: number): number {
    return a + (b - a) * rnd();
}

const PROPS: PropSpot[] = [];
const colliders: { x: number; z: number; r: number }[] = [];

function addProp(kind: string, x: number, z: number, s: number, ry: number, y: number, collide: number): void {
    // Keep the Dino Home glade clear of wild trees, flowers and rocks (clouds and the dock are exempt).
    if (kind !== "Cloud" && kind !== "Dock") {
        const hx = x - HOME_X;
        const hz = z - HOME_Z;
        if (hx * hx + hz * hz < HOME_CLEAR * HOME_CLEAR) {
            return;
        }
    }
    PROPS.push({ kind: kind, x: x, z: z, s: s, ry: ry, y: y, collide: collide });
    if (collide > 0) {
        colliders.push({ x: x, z: z, r: collide * s });
    }
}

/** Smallest gap between an existing prop of the given kind family and (x, z). */
function gapTo(kinds: string[], x: number, z: number): number {
    let best = 1e9;
    for (const p of PROPS) {
        let match = false;
        for (const k of kinds) {
            if (p.kind === k) {
                match = true;
            }
        }
        if (!match) {
            continue;
        }
        const d = Math.sqrt((p.x - x) * (p.x - x) + (p.z - z) * (p.z - z));
        if (d < best) {
            best = d;
        }
    }
    return best;
}

function landOK(x: number, z: number, margin: number): boolean {
    return groundH(x, z) > WATER_Y + margin && Math.sqrt(x * x + z * z) < WORLD_R - 8 && lakeD(x, z) > 1.03;
}

const TREE_KINDS: string[] = ["TreeRound", "TreePine", "TreeBirch", "TreeBlossom"];

function placeTrees(kind: string, count: number, cx: number, cz: number, rMin: number, rMax: number, scaleMin: number, scaleMax: number, gap: number, margin: number, collide: number): void {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < count * 45) {
        tries++;
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rr(rMin * rMin, rMax * rMax));
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        if (!landOK(x, z, margin)) {
            continue;
        }
        if (pathDist(x, z) < 2.8) {
            continue;
        }
        if (Math.sqrt((x - SPAWN_X) * (x - SPAWN_X) + (z - SPAWN_Z) * (z - SPAWN_Z)) < 8.5) {
            continue;
        }
        if (gapTo(TREE_KINDS, x, z) < gap) {
            continue;
        }
        if (Math.sqrt((x - TRIKE_HOME_X) * (x - TRIKE_HOME_X) + (z - TRIKE_HOME_Z) * (z - TRIKE_HOME_Z)) < 5) {
            continue;
        }
        if (Math.sqrt((x - STEG_HOME_X) * (x - STEG_HOME_X) + (z - STEG_HOME_Z) * (z - STEG_HOME_Z)) < 5) {
            continue;
        }
        if (Math.sqrt((x - TREX_HOME_X) * (x - TREX_HOME_X) + (z - TREX_HOME_Z) * (z - TREX_HOME_Z)) < 4.5) {
            continue;
        }
        if (Math.sqrt((x - 26.5) * (x - 26.5) + (z + 13.5) * (z + 13.5)) < 4.6) {
            continue;
        }
        if (Math.sqrt((x - DOCK_X) * (x - DOCK_X) + (z - DOCK_Z) * (z - DOCK_Z)) < 4.6) {
            continue;
        }
        addProp(kind, x, z, rr(scaleMin, scaleMax), rnd() * Math.PI * 2, NaN, collide);
        placed++;
    }
}

// ---- Hero landmarks ----------------------------------------------------------------------
// 1. Hero tree: the T-Rex peeks out from behind this one (collider checked by habitat.ts!).
addProp("TreeRound", HERO_TREE_X, HERO_TREE_Z, 1.32, 0.6, NaN, 0.82);

// 2. Wooden lakeside dock inviting the child into the turquoise lagoon
const dockYaw = yawToFace(LAKE_X - DOCK_X, LAKE_Z - DOCK_Z);
addProp("Dock", DOCK_X, DOCK_Z, 1.0, dockYaw, WATER_Y - 0.05, 0);
// Keep front mooring posts solid so players walk beside or jump cleanly off the shore
const dockFx = Math.cos(dockYaw);
const dockFz = -Math.sin(dockYaw);
const dockRx = Math.sin(dockYaw);
const dockRz = Math.cos(dockYaw);
colliders.push({ x: DOCK_X + dockFx * 2.3 + dockRx * 1.08, z: DOCK_Z + dockFz * 2.3 + dockRz * 1.08, r: 0.28 });
colliders.push({ x: DOCK_X + dockFx * 2.3 - dockRx * 1.08, z: DOCK_Z + dockFz * 2.3 - dockRz * 1.08, r: 0.28 });

// 3. Cheerful wooden trail signpost right beside the meadow fork (clear of the forward walk line)
addProp("Signpost", 5.8, 12.6, 0.96, -0.55, NaN, 0.28);

// 4. Mossy stone arch framing the entrance to the forest glade (walk right through the centre!)
const ARCH_X = 26.5;
const ARCH_Z = -13.5;
const ARCH_RY = -0.82;
addProp("StoneArch", ARCH_X, ARCH_Z, 1.05, ARCH_RY, NaN, 0);
const archLx = Math.cos(ARCH_RY);
const archLz = -Math.sin(ARCH_RY);
colliders.push({ x: ARCH_X - archLx * 2.15, z: ARCH_Z - archLz * 2.15, r: 0.88 });
colliders.push({ x: ARCH_X + archLx * 2.15, z: ARCH_Z + archLz * 2.15, r: 0.88 });

// ---- Trees -------------------------------------------------------------------------------
// Forest grove: a rich mixed wood on the north-east side.
placeTrees("TreeRound", 10, FOREST_X, FOREST_Z, 2, FOREST_R, 1.05, 1.48, 3.4, 0.35, 0.62);
placeTrees("TreePine", 9, FOREST_X, FOREST_Z, 2, FOREST_R, 1.0, 1.45, 3.0, 0.35, 0.5);
placeTrees("TreeBirch", 7, FOREST_X, FOREST_Z, 2.5, FOREST_R, 1.0, 1.3, 3.0, 0.35, 0.42);
placeTrees("TreeBlossom", 4, FOREST_X, FOREST_Z, 3, FOREST_R + 2.5, 0.95, 1.25, 4.0, 0.35, 0.5);

// Scattered meadow, lakeshore and mid-ring trees.
placeTrees("TreeRound", 5, 0, 0, 12, 46, 0.95, 1.3, 7.2, 0.45, 0.62);
placeTrees("TreeBirch", 4, 0, 0, 10, 44, 0.95, 1.2, 6.8, 0.45, 0.42);
placeTrees("TreeBlossom", 4, LAKE_X, LAKE_Z, LAKE_RX + 1, LAKE_RX + 7, 0.92, 1.22, 6.2, 0.55, 0.5);
placeTrees("TreePine", 8, 0, 0, 40, 56, 1.05, 1.5, 5.2, 0.5, 0.5);

// Valley rim hillside silhouettes (r = 50..64, crowning the visible green hillsides around the valley!)
for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2 + rr(-0.06, 0.06);
    const r = i % 2 === 0 ? rr(50, 57) : rr(56, 63);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (lakeD(x, z) < 1.16) {
        continue;
    }
    const pick = i % 5;
    const kind = pick === 0 || pick === 2 ? "TreePine" : pick === 1 || pick === 3 ? "TreeRound" : "TreeBlossom";
    addProp(kind, x, z, rr(1.35, 2.05), rnd() * Math.PI * 2, NaN, 0);
}
for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rr(-0.14, 0.14);
    const r = rr(52, 62);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (lakeD(x, z) < 1.14) {
        continue;
    }
    addProp("RockBig", x, z, rr(1.25, 1.95), rnd() * Math.PI * 2, NaN, 0);
}

// ---- Bushes, ferns & mushrooms -----------------------------------------------------------
for (let i = 0; i < 30; i++) {
    for (let t = 0; t < 30; t++) {
        const nearForest = i < 14;
        const a = rnd() * Math.PI * 2;
        const cx = nearForest ? FOREST_X : 0;
        const cz = nearForest ? FOREST_Z : 0;
        const r = nearForest ? rr(FOREST_R - 5, FOREST_R + 4) : rr(8, 46);
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        if (!landOK(x, z, 0.35) || pathDist(x, z) < 2.2 || gapTo(["Bush", "BushBerry"], x, z) < 2.3 || gapTo(TREE_KINDS, x, z) < 1.5) {
            continue;
        }
        if (Math.sqrt((x - TREX_HOME_X) * (x - TREX_HOME_X) + (z - TREX_HOME_Z) * (z - TREX_HOME_Z)) < 3.6) {
            continue;
        }
        addProp(i % 3 === 0 ? "BushBerry" : "Bush", x, z, rr(0.85, 1.35), rnd() * Math.PI * 2, NaN, 0.5);
        break;
    }
}

// Ferns and spotted mushrooms around the forest floor and hero tree glade
for (let i = 0; i < 44; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * (FOREST_R + 2.5);
    const x = FOREST_X + Math.cos(a) * r;
    const z = FOREST_Z + Math.sin(a) * r;
    if (!landOK(x, z, 0.3) || pathDist(x, z) < 1.6) {
        continue;
    }
    if (i < 22) {
        if (gapTo(TREE_KINDS, x, z) > 0.95) {
            addProp("Fern", x, z, rr(0.85, 1.3), rnd() * Math.PI * 2, NaN, 0);
        }
    } else if (gapTo(TREE_KINDS, x, z) < 2.6) {
        addProp("Mushroom", x, z, rr(0.75, 1.15), rnd() * Math.PI * 2, NaN, 0);
    }
}
// Extra cosy mushrooms & ferns right beside the Hero Tree and Stone Arch
addProp("Mushroom", HERO_TREE_X - 1.25, HERO_TREE_Z + 0.9, 0.95, 0.5, NaN, 0);
addProp("Fern", HERO_TREE_X + 1.3, HERO_TREE_Z - 1.1, 1.1, 1.8, NaN, 0);
addProp("Mushroom", ARCH_X - 2.6, ARCH_Z + 1.5, 1.05, 2.2, NaN, 0);
addProp("Mushroom", ARCH_X + 2.5, ARCH_Z - 1.4, 0.9, 0.9, NaN, 0);
addProp("Fern", ARCH_X - 3.1, ARCH_Z + 0.4, 1.15, 0.4, NaN, 0);
addProp("Fern", ARCH_X + 3.0, ARCH_Z - 0.5, 1.1, 2.7, NaN, 0);

// ---- Rocks, logs, stepping stones & shore pebbles ----------------------------------------
const ROCK_SPOTS: number[][] = [
    [13.5, 9.5, 1.0], [-15, 12, 0.85], [7.5, -1.5, 0.8], [-2.5, 26, 0.9], [23, 9, 0.8], [-24, 24, 1.0], [8, 30, 0.85],
    [5.5, -10.5, 0.9], [-6, -36, 0.9], [-33, -2, 0.95], [34, 4, 0.9], [-12, -42, 0.85], [30, -40, 0.95], [42, -14, 0.85],
];
for (let i = 0; i < ROCK_SPOTS.length; i++) {
    const sp = ROCK_SPOTS[i] ?? [0, 0, 1];
    const x = sp[0] ?? 0;
    const z = sp[1] ?? 0;
    if (landOK(x, z, 0.1) && pathDist(x, z) > 2.0) {
        addProp("RockA", x, z, sp[2] ?? 1, rnd() * Math.PI * 2, NaN, 0.62);
    }
}
const BIG_ROCKS: number[][] = [[-26, 8, 1.0], [16, 24, 0.85], [36, -8, 0.95], [-4, -34, 0.9], [-34, -30, 0.9]];
for (let i = 0; i < BIG_ROCKS.length; i++) {
    const sp = BIG_ROCKS[i] ?? [0, 0, 1];
    addProp("RockBig", sp[0] ?? 0, sp[1] ?? 0, sp[2] ?? 1, rnd() * Math.PI * 2, NaN, 1.05);
}

// Fallen logs (centred properly so the 3 collider circles match the visual trunk!)
const LOG_SPOTS: number[][] = [[13.2, -1.6, 0.92, 0.55], [-17.5, 20.5, 0.9, 2.3], [6.5, -23.5, 0.85, 4.0]];
for (let i = 0; i < LOG_SPOTS.length; i++) {
    const sp = LOG_SPOTS[i] ?? [0, 0, 1, 0];
    const x = sp[0] ?? 0;
    const z = sp[1] ?? 0;
    const sc = sp[2] ?? 1;
    const ry = sp[3] ?? 0;
    addProp("Log", x, z, sc, ry, NaN, 0);
    const dx = Math.cos(ry);
    const dz = -Math.sin(ry);
    for (let k = -1; k <= 1; k++) {
        colliders.push({ x: x + dx * k * 0.85 * sc, z: z + dz * k * 0.85 * sc, r: 0.36 * sc });
    }
}

// Stepping stones along the lake trail entrance to the dock
const STEP_SPOTS: number[][] = [
    [-0.2, 9.2, 0.85, 0.4], [-2.5, 7.8, 0.9, 1.2], [-4.8, 6.2, 0.88, 2.1], [-6.2, 4.8, 0.92, 0.7],
    [5.8, 9.8, 0.82, 1.9], [8.5, 7.2, 0.86, 0.3], [12.4, 2.8, 0.84, 2.6],
];
for (let i = 0; i < STEP_SPOTS.length; i++) {
    const sp = STEP_SPOTS[i] ?? [0, 0, 0.85, 0];
    addProp("SteppingStone", sp[0] ?? 0, sp[1] ?? 0, sp[2] ?? 0.85, sp[3] ?? 0, NaN, 0);
}

// River pebbles along the sandy beach & underwater shallows
for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + rr(-0.1, 0.1);
    const sh = findShore(a, WATER_Y + rr(-0.35, 0.35));
    addProp("PebbleCluster", sh.x, sh.z, rr(0.75, 1.25), rnd() * Math.PI * 2, NaN, 0);
}

// ---- Lake flora & Underwater reef world --------------------------------------------------
for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + rr(-0.08, 0.08);
    const dirX = Math.cos(a);
    const dirZ = Math.sin(a);
    for (let step = 12; step < 34; step += 0.2) {
        const x = LAKE_X + dirX * step;
        const z = LAKE_Z + dirZ * step;
        const h = groundH(x, z);
        const d = lakeD(x, z);
        if (d < 1.08 && d > 0.86 && h > WATER_Y - 0.55 && h < WATER_Y + 0.45) {
            if (Math.sqrt((x - DOCK_X) * (x - DOCK_X) + (z - DOCK_Z) * (z - DOCK_Z)) > 3.2) {
                addProp("Reed", x, z, rr(0.85, 1.25), rnd() * Math.PI * 2, NaN, 0);
            }
            break;
        }
    }
}
for (let i = 0; i < 24; i++) {
    const a = rr(0, Math.PI * 2);
    const d = rr(0.56, 0.86);
    const x = LAKE_X + Math.cos(a) * LAKE_RX * d;
    const z = LAKE_Z + Math.sin(a) * LAKE_RZ * d;
    if (waterDepthAt(x, z) > 0.35 && waterDepthAt(x, z) < 2.2) {
        if (Math.sqrt((x - DOCK_X) * (x - DOCK_X) + (z - DOCK_Z) * (z - DOCK_Z)) > 3.2) {
            addProp("LilyPad", x, z, rr(0.85, 1.35), rnd() * Math.PI * 2, WATER_Y + 0.015, 0);
        }
    }
}

// Underwater coral reef rocks & lush swaying seaweed across the lakebed!
export const BUBBLE_SPOTS: { x: number; y: number; z: number }[] = [];
for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + rr(-0.18, 0.18);
    const d = rr(0.28, 0.72);
    const x = LAKE_X + Math.cos(a) * LAKE_RX * d;
    const z = LAKE_Z + Math.sin(a) * LAKE_RZ * d;
    const depth = waterDepthAt(x, z);
    if (depth > 1.8) {
        addProp("CoralRock", x, z, rr(0.85, 1.45), rnd() * Math.PI * 2, NaN, 0);
        if (i % 2 === 0) {
            BUBBLE_SPOTS.push({ x: x, y: groundH(x, z) + 0.8, z: z });
        }
    }
}
for (let i = 0; i < 28; i++) {
    const a = rr(0, Math.PI * 2);
    const d = rr(0.2, 0.82);
    const x = LAKE_X + Math.cos(a) * LAKE_RX * d;
    const z = LAKE_Z + Math.sin(a) * LAKE_RZ * d;
    if (waterDepthAt(x, z) > 1.45) {
        addProp("Seaweed", x, z, rr(0.75, 1.35), rnd() * Math.PI * 2, NaN, 0);
    }
}

// ---- Wildflower clusters & lush meadow grass ---------------------------------------------
const FLOWER_KINDS: string[] = ["FlowerPink", "FlowerSun", "FlowerWhite"];
for (let i = 0; i < 76; i++) {
    const a = rnd() * Math.PI * 2;
    const r = rr(5.5, 46);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!landOK(x, z, 0.4) || pathDist(x, z) < 1.85) {
        continue;
    }
    if (gapTo(TREE_KINDS, x, z) < 1.25 || gapTo(FLOWER_KINDS, x, z) < 0.45) {
        continue;
    }
    if (Math.sqrt((x - SPAWN_X) * (x - SPAWN_X) + (z - SPAWN_Z) * (z - SPAWN_Z)) < 4.5) {
        continue;
    }
    const kind = FLOWER_KINDS[i % 3] ?? "FlowerPink";
    addProp(kind, x, z, rr(0.72, 1.08), rnd() * Math.PI * 2, NaN, 0);
}

// Dense meadow grass tufts everywhere on land (Clay auto-batches same-material clones!)
for (let i = 0; i < 190; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 56;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (!landOK(x, z, 0.22) || pathDist(x, z) < 1.65) {
        continue;
    }
    if (gapTo(["Grass"], x, z) < 0.72) {
        continue;
    }
    addProp("Grass", x, z, rr(0.85, 1.45), rnd() * Math.PI * 2, NaN, 0);
}

// Puffy smooth cumulus clouds drifting across the sunny morning sky
for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + rr(-0.22, 0.22);
    const r = rr(18, 66);
    addProp("Cloud", Math.cos(a) * r, Math.sin(a) * r, rr(2.2, 3.6), rnd() * Math.PI * 2, rr(26, 40), 0);
}

// Hand-placed welcome cluster framing the spawn view toward the path, dock, lake & forest
addProp("TreeBlossom", -2.4, 10.6, 1.12, 0.4, NaN, 0.62);
addProp("TreeBirch", 9.0, 12.6, 1.14, 1.9, NaN, 0.6);
addProp("Bush", 6.8, 10.8, 0.96, 0.8, NaN, 0.45);
addProp("BushBerry", -4.8, 13.8, 0.96, 2.1, NaN, 0.4);
addProp("RockA", 7.6, 15.2, 1.12, 0.7, NaN, 0.62 * 1.12);
const WELCOME_FLOWERS: number[][] = [
    [0.1, 14.8, 0.88], [5.1, 14.6, 0.92], [5.8, 13.7, 0.82], [-0.9, 15.8, 0.86],
    [-2.6, 14.7, 0.94], [6.6, 13.0, 0.84], [-0.4, 12.3, 0.9], [-3.4, 12.2, 0.84],
    [1.6, 11.4, 0.86], [7.8, 14.0, 0.9],
];
for (let i = 0; i < WELCOME_FLOWERS.length; i++) {
    const f = WELCOME_FLOWERS[i] ?? [0, 0, 1];
    addProp(FLOWER_KINDS[i % 3] ?? "FlowerPink", f[0] ?? 0, f[1] ?? 0, f[2] ?? 1, i * 1.37, NaN, 0);
}
const WELCOME_GRASS: number[][] = [
    [0.6, 15.8, 1.2], [5.4, 15.8, 1.25], [-1.5, 14.0, 1.2], [6.4, 14.5, 1.1],
    [-3.0, 15.6, 1.15], [0.2, 11.1, 1.1], [6.8, 12.2, 1.2], [4.9, 16.4, 1.05],
    [-0.7, 17.2, 1.1], [-4.2, 12.6, 1.15], [8.1, 11.6, 1.15],
];
for (let i = 0; i < WELCOME_GRASS.length; i++) {
    const g = WELCOME_GRASS[i] ?? [0, 0, 1];
    addProp("Grass", g[0] ?? 0, g[1] ?? 0, g[2] ?? 1, i * 0.91, NaN, 0);
}

/** Cheerful meadow flower centres where fluttering butterflies orbit. */
export const BUTTERFLY_SPOTS: { x: number; z: number; r: number }[] = [
    { x: 1.5, z: 13.5, r: 2.2 },
    { x: -1.8, z: 12.5, r: 2.0 },
    { x: 6.2, z: 13.2, r: 2.1 },
    { x: 8.8, z: 5.0, r: 2.8 },
    { x: 15.5, z: -2.0, r: 2.6 },
    { x: -6.0, z: 7.5, r: 2.4 },
    { x: -12.0, z: 11.0, r: 2.6 },
    { x: 22.0, z: -11.0, r: 2.5 },
    { x: 3.0, z: -4.0, r: 2.8 },
    { x: 12.0, z: 14.0, r: 2.4 },
];

export { PROPS, colliders };

/** Sarcosuchus basking spot on the shore + the point where it slips into the water. */
export const SARC_WATER_X = LAKE_X + Math.cos(0.9) * LAKE_RX * 0.74;
export const SARC_WATER_Z = LAKE_Z + Math.sin(0.9) * LAKE_RZ * 0.74;
