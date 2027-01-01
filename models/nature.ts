// Storybook low-poly nature & landmark kit for the open-world habitat.
// Every prototype is a top-level group pivoted at ground centre (mm, Z up), with same-material
// pieces merged to keep draw calls low while giving lush, smooth-shaded toy-world silhouettes.
import * as s from "clay/modeling";
import { Object3D, Vector2, Vector3 } from "three";

// Warm storybook sunlit palette
const BARK = 0x8b5a3c;
const BARK_DARK = 0x6b422a;
const BARK_WARM = 0xa8704a;
const BIRCH = 0xf2ead8;
const BIRCH_MARK = 0x52463a;
const LEAF_DEEP = 0x348244;
const LEAF_GREEN = 0x4ca64a;
const LEAF_LIGHT = 0x76c954;
const LEAF_SUN = 0x9ce062;
const PINE_DEEP = 0x256d50;
const PINE_MID = 0x358860;
const PINE_LIGHT = 0x4ea672;
const BLOSSOM_DEEP = 0xed8eb5;
const BLOSSOM = 0xf9b2cf;
const BLOSSOM_LIGHT = 0xffd5e6;
const APPLE = 0xf0564a;
const ROCK = 0x9aa4ad;
const ROCK_DARK = 0x7c8691;
const ROCK_WARM = 0xb9b09e;
const LOG_END = 0xe8c99b;
const MOSS = 0x68b54e;
const MOSS_LIGHT = 0x85cc5e;
const REED = 0x62a84a;
const REED_LIGHT = 0x7ec05a;
const CATTAIL = 0x7a482a;
const PAD = 0x4ca356;
const PAD_LIGHT = 0x6abf62;
const FLOWER_PINK = 0xf76ea6;
const FLOWER_PINK2 = 0xffa6c9;
const FLOWER_SUN = 0xffc838;
const FLOWER_SUN2 = 0xffe478;
const FLOWER_CORE = 0x8c4e18;
const PETAL_WHITE = 0xfffaf0;
const PETAL_LAV = 0xe8d9ff;
const STEM = 0x4b9944;
const MUSH_CAP = 0xe84e42;
const MUSH_CAP2 = 0xf47a3e;
const MUSH_DOT = 0xfff7ec;
const MUSH_STEM = 0xf5ead4;
const CLOUD = 0xffffff;
const CLOUD_SHADE = 0xf2f7fc;
const WOOD_PLANK = 0xb87d4e;
const WOOD_LIGHT = 0xd29968;
const WOOD_POST = 0x7c4e2e;
const ROPE = 0xe0c48c;
const LANTERN_GLOW = 0xffe488;
const LANTERN_CAP = 0x3b4d5e;
const SEAWEED_A = 0x2ba87e;
const SEAWEED_B = 0x47c98f;
const CORAL_PINK = 0xff7c98;
const CORAL_ORANGE = 0xff9f52;
const CORAL_PURP = 0x9b7ee8;
const HEART_PINK = 0xff66a3;
const STAR_GOLD = 0xffd645;
const BUTT_BODY = 0x3b2d4a;
const BUTT_WING = 0xffc845;
const BUTT_ACCENT = 0xff70a6;

function paint(part: s.Part, color: number, roughness: number = 0.82): s.Part {
    s.material(part, "plastic", { color: color, roughness: roughness });
    return part;
}

function mergePaint(parts: s.Part[], color: number, roughness: number = 0.82, shadeDeg: number = 70): s.Part {
    const first = parts[0];
    if (first === undefined) {
        throw new Error("mergePaint requires at least one part");
    }
    if (parts.length > 1) {
        s.merge(...parts);
    }
    if (shadeDeg > 0) {
        s.shade(first, shadeDeg);
    }
    return paint(first, color, roughness);
}

/** Ellipsoid made from a sphere scaled about its base and centred on (cx, cy, cz). */
function blob(name: string, dia: number, sx: number, sy: number, sz: number, cx: number, cy: number, cz: number): s.Part {
    const sp = s.sphere(name, dia);
    s.scaleAxes(sp, new Vector3(sx, sy, sz));
    s.at(sp, { x: cx, y: cy, z: cz - (dia * sz) / 2 });
    return sp;
}

function openPath(points: Vector3[]): s.Path {
    const p = s.spline(points);
    if (!(p instanceof s.Path)) {
        throw new Error("Expected open spline path");
    }
    return p;
}

// ---- Trees -------------------------------------------------------------------------------

function buildTreeRound(): s.Part {
    // Organic gently curved trunk with flared roots and two peeking branches
    const trunk = s.wire("Trunk", openPath([
        new Vector3(0, 0, -60),
        new Vector3(25, -15, 650),
        new Vector3(50, 20, 1450),
        new Vector3(15, 10, 2050),
    ]), { diameters: [[0, 620], [0.16, 420], [0.55, 310], [1, 210]], tip: "flat" });
    const branchL = s.wire("BranchL", openPath([
        new Vector3(30, 0, 1280),
        new Vector3(-340, -180, 1620),
    ]), { diameters: [[0, 200], [1, 110]], tip: "round" });
    const branchR = s.wire("BranchR", openPath([
        new Vector3(40, 10, 1380),
        new Vector3(360, 210, 1700),
    ]), { diameters: [[0, 180], [1, 100]], tip: "round" });
    const wood = mergePaint([trunk, branchL, branchR], BARK, 0.88, 68);

    // Flared root buttresses
    const roots: s.Part[] = [];
    for (let i = 0; i < 4; i++) {
        const a = (i * 90 + 25) * (Math.PI / 180);
        const r = blob("Root" + i, 440, 1.3, 0.85, 0.62, Math.cos(a) * 240, Math.sin(a) * 240, 80);
        s.at(r, { rz: i * 90 + 25 });
        roots.push(r);
    }
    const rootM = mergePaint(roots, BARK_DARK, 0.9, 65);

    // Rich three-tone puffy storybook canopy: deep shaded underside, lush mid crown, sunlit top
    const deepPuffs: s.Part[] = [
        blob("DeepA", 1680, 1.05, 0.98, 0.78, -620, -340, 1720),
        blob("DeepB", 1560, 1.02, 1.0, 0.76, 480, -520, 1680),
        blob("DeepC", 1500, 1.0, 1.02, 0.78, 120, 560, 1740),
    ];
    const midPuffs: s.Part[] = [
        blob("MidCenter", 2320, 1.08, 1.04, 0.86, 0, 0, 2180),
        blob("MidL", 1640, 1.04, 0.96, 0.84, -760, 240, 2080),
        blob("MidR", 1540, 1.0, 1.02, 0.82, 740, 120, 2020),
        blob("MidFront", 1420, 1.0, 0.98, 0.8, -160, -700, 1980),
    ];
    const topPuffs: s.Part[] = [
        blob("TopA", 1680, 1.04, 1.0, 0.82, 140, 60, 2940),
        blob("TopB", 1220, 1.0, 0.96, 0.78, -480, -140, 2680),
        blob("TopC", 1120, 0.98, 1.0, 0.78, 520, 280, 2600),
    ];
    const apples: s.Part[] = [
        blob("App0", 160, 1, 1, 0.92, -880, -420, 1780),
        blob("App1", 150, 1, 1, 0.92, 620, -640, 1840),
        blob("App2", 155, 1, 1, 0.92, 420, 720, 1920),
        blob("App3", 145, 1, 1, 0.92, -320, 680, 2120),
    ];

    return s.group(
        "TreeRound",
        rootM,
        wood,
        mergePaint(deepPuffs, LEAF_DEEP, 0.84, 75),
        mergePaint(midPuffs, LEAF_GREEN, 0.82, 75),
        mergePaint(topPuffs, LEAF_LIGHT, 0.8, 75),
        mergePaint(apples, APPLE, 0.42, 75),
    );
}

function buildTreePine(): s.Part {
    // Tapered sturdy trunk with flared base (NO silly lollipop sphere tip!)
    const trunk = s.cone("Trunk", 420, 1250, 170);
    s.shade(trunk, 65);
    paint(trunk, BARK_DARK, 0.9);

    // 4 layered softly drooping bough tiers tapering cleanly to a soft rounded pine apex
    const t1 = s.cone("Tier1", 2240, 1420, 420);
    s.at(t1, { z: 620 });
    s.shade(t1, 55);
    const t1Under = s.cone("Tier1Trim", 2140, 220, 1920);
    s.at(t1Under, { z: 540 });
    const t2 = s.cone("Tier2", 1840, 1340, 320);
    s.at(t2, { z: 1320 });
    const t3 = s.cone("Tier3", 1400, 1260, 200);
    s.at(t3, { z: 1980 });
    const t4 = s.cone("Tier4", 920, 1120, 46);
    s.fillet(t4, 22, "top");
    s.at(t4, { z: 2620 });

    const darkTiers = mergePaint([t1, t1Under], PINE_DEEP, 0.85, 58);
    const midTiers = mergePaint([t2, t3], PINE_MID, 0.83, 58);
    const topTier = mergePaint([t4], PINE_LIGHT, 0.8, 60);
    return s.group("TreePine", trunk, darkTiers, midTiers, topTier);
}

function buildTreeBirch(): s.Part {
    // Slender graceful white birch trunk with gentle curve and V-forked limbs
    const trunk = s.wire("Trunk", openPath([
        new Vector3(0, 0, -40),
        new Vector3(-20, 15, 900),
        new Vector3(30, -10, 1850),
        new Vector3(55, 10, 2600),
    ]), { diameters: [[0, 300], [0.2, 230], [0.65, 190], [1, 130]], tip: "flat" });
    const fork = s.wire("Fork", openPath([
        new Vector3(20, 0, 1680),
        new Vector3(-240, 140, 2250),
    ]), { diameters: [[0, 140], [1, 80]], tip: "round" });
    const birchWood = mergePaint([trunk, fork], BIRCH, 0.82, 70);

    // Subtle dark bark bands tucked flush around the trunk
    const marks: s.Part[] = [];
    const specs: number[][] = [[340, 228], [760, 214], [1160, 202], [1560, 192], [1980, 174]];
    for (let i = 0; i < specs.length; i++) {
        const sp = specs[i] ?? [400, 200];
        const m = s.cylinder("Mark" + i, (sp[1] ?? 200) + 12, 46);
        s.at(m, { z: sp[0] ?? 400, rx: (i % 2 === 0 ? 5 : -5) });
        marks.push(m);
    }
    const markM = mergePaint(marks, BIRCH_MARK, 0.9, 65);

    // Airy sunlit lime-gold birch canopy puffs
    const midCanopy = mergePaint([
        blob("CanA", 1680, 1.05, 0.96, 0.92, 40, 0, 2620),
        blob("CanB", 1280, 1.0, 0.95, 0.9, -460, 220, 2340),
        blob("CanC", 1220, 0.98, 1.02, 0.88, 440, -200, 2360),
    ], LEAF_LIGHT, 0.8, 75);
    const sunCanopy = mergePaint([
        blob("SunA", 1220, 1.0, 0.98, 0.85, 120, 80, 3180),
        blob("SunB", 980, 1.0, 0.95, 0.85, -360, 180, 2820),
        blob("SunC", 920, 0.96, 1.0, 0.84, 380, -140, 2760),
    ], LEAF_SUN, 0.78, 75);

    return s.group("TreeBirch", birchWood, markM, midCanopy, sunCanopy);
}

function buildTreeBlossom(): s.Part {
    // Graceful curving sakura trunk with forked limbs
    const trunk = s.wire("Trunk", openPath([
        new Vector3(0, 0, -50),
        new Vector3(-35, 20, 560),
        new Vector3(30, -15, 1240),
        new Vector3(70, 20, 1760),
    ]), { diameters: [[0, 480], [0.22, 330], [0.65, 250], [1, 170]], tip: "flat" });
    const limbL = s.wire("LimbL", openPath([
        new Vector3(0, 0, 1120),
        new Vector3(-420, -160, 1520),
    ]), { diameters: [[0, 180], [1, 100]], tip: "round" });
    const limbR = s.wire("LimbR", openPath([
        new Vector3(30, 0, 1180),
        new Vector3(380, 240, 1500),
    ]), { diameters: [[0, 170], [1, 96]], tip: "round" });
    const wood = mergePaint([trunk, limbL, limbR], BARK_DARK, 0.88, 68);

    const deepPink = mergePaint([
        blob("DeepA", 1480, 1.08, 1.0, 0.78, -580, -240, 1680),
        blob("DeepB", 1380, 1.04, 1.0, 0.76, 460, 420, 1620),
    ], BLOSSOM_DEEP, 0.8, 75);
    const midPink = mergePaint([
        blob("MidA", 2060, 1.12, 1.04, 0.84, 0, 0, 2040),
        blob("MidB", 1360, 1.05, 0.96, 0.8, 600, -340, 1840),
        blob("MidC", 1280, 1.0, 1.02, 0.8, -420, 480, 1880),
    ], BLOSSOM, 0.78, 75);
    const topPink = mergePaint([
        blob("TopA", 1520, 1.08, 1.0, 0.8, 180, 100, 2680),
        blob("TopB", 1120, 1.0, 1.0, 0.78, -480, -120, 2320),
    ], BLOSSOM_LIGHT, 0.76, 75);

    return s.group("TreeBlossom", wood, deepPink, midPink, topPink);
}

// ---- Ground foliage & flowers ------------------------------------------------------------

function buildBush(berries: boolean): s.Part {
    const name = berries ? "BushBerry" : "Bush";
    const deep = mergePaint([
        blob("PuffA", 1040, 1.06, 1.0, 0.8, 0, 0, 440),
        blob("PuffB", 840, 1.02, 0.98, 0.78, -500, 160, 340),
    ], LEAF_DEEP, 0.84, 75);
    const mid = mergePaint([
        blob("PuffC", 820, 1.0, 1.02, 0.82, 460, -180, 360),
        blob("PuffD", 720, 1.0, 0.96, 0.82, 120, 460, 340),
        blob("PuffTop", 760, 1.02, 1.0, 0.78, -80, -140, 660),
    ], LEAF_GREEN, 0.82, 75);
    const top = mergePaint([
        blob("PuffSun", 520, 1.0, 1.0, 0.75, 220, 120, 640),
    ], LEAF_LIGHT, 0.8, 75);
    const kids: s.Part[] = [deep, mid, top];
    if (berries) {
        const spots: number[][] = [
            [140, -440, 560], [-320, -280, 540], [420, 220, 510],
            [-540, 240, 440], [40, 500, 490], [600, -140, 420],
            [-120, -220, 760], [260, 160, 720],
        ];
        const bList: s.Part[] = [];
        for (let i = 0; i < spots.length; i++) {
            const p = spots[i] ?? [0, 0, 400];
            bList.push(blob("Berry" + i, 138, 1.0, 1.0, 1.0, p[0] ?? 0, p[1] ?? 0, p[2] ?? 0));
        }
        kids.push(mergePaint(bList, 0xf2495a, 0.4, 75));
    }
    return s.group(name, ...kids);
}

function buildFern(): s.Part {
    const even: s.Part[] = [];
    const odd: s.Part[] = [];
    const count = 6;
    for (let i = 0; i < count; i++) {
        const a = ((i / count) * 360 + (i % 2) * 14) * (Math.PI / 180);
        const len = i % 2 === 0 ? 1100 : 880;
        const frond = s.wedge("Frond" + i, 240, len, 70, 20);
        s.at(frond, { z: 30, rx: -22, rz: (a * 180) / Math.PI - 90 });
        if (i % 2 === 0) even.push(frond);
        else odd.push(frond);
    }
    return s.group("Fern", mergePaint(even, 0x4ca848, 0.78, 65), mergePaint(odd, 0x6dc756, 0.78, 65));
}

function buildGrass(): s.Part {
    // Crisp low-poly meadow grass tuft (5 tapered cones instead of 9 spline wires -> ~10x fewer tris!)
    const bladesA: s.Part[] = [];
    const bladesB: s.Part[] = [];
    const specs: number[][] = [
        [0, 0, 520, 10, 0],
        [95, 45, 490, 24, 52],
        [-85, 65, 410, 28, 128],
        [-75, -80, 460, 22, 205],
        [88, -72, 390, 30, 300],
    ];
    for (let i = 0; i < specs.length; i++) {
        const sp = specs[i] ?? [0, 0, 440, 22, 0];
        const x = sp[0] ?? 0, y = sp[1] ?? 0, h = sp[2] ?? 440, lean = sp[3] ?? 22, deg = sp[4] ?? 0;
        const b = s.cone("Blade" + i, 104, h, 8);
        s.at(b, { x: x, y: y, z: -15, ry: lean, rz: deg });
        if (i % 2 === 0) bladesA.push(b);
        else bladesB.push(b);
    }
    return s.group("Grass", mergePaint(bladesA, 0x5ab84a, 0.78, 60), mergePaint(bladesB, 0x7fd256, 0.76, 60));
}

function buildFlowerCluster(name: string, petalColor: number, petalColor2: number, coreColor: number): s.Part {
    // Lightweight stylized wildflower tuft (3 varied-height stems + crisp 5-petal discs + basal leaves)
    const stems: s.Part[] = [];
    const petalsA: s.Part[] = [];
    const petalsB: s.Part[] = [];
    const cores: s.Part[] = [];
    const blooms: number[][] = [
        [0, 0, 460, 1.0],
        [200, 120, 360, 0.84],
        [-180, 140, 320, 0.76],
    ];
    for (let bi = 0; bi < blooms.length; bi++) {
        const bl = blooms[bi] ?? [0, 0, 420, 1];
        const bx = bl[0] ?? 0, by = bl[1] ?? 0, bz = bl[2] ?? 420, sc = bl[3] ?? 1;
        const stem = s.cone("Stem" + bi, 54 * sc, bz + 20, 30 * sc);
        s.at(stem, { x: bx, y: by, z: -15 });
        stems.push(stem);

        const pCount = 5;
        for (let i = 0; i < pCount; i++) {
            const a = ((i / pCount) * 360 + bi * 22) * (Math.PI / 180);
            const p = s.cylinder("P" + bi + "_" + i, 175 * sc, 44 * sc);
            s.at(p, { x: bx + Math.cos(a) * 116 * sc, y: by + Math.sin(a) * 116 * sc, z: bz });
            if (i % 2 === 0) petalsA.push(p);
            else petalsB.push(p);
        }
        const core = s.cylinder("Core" + bi, 150 * sc, 64 * sc);
        s.at(core, { x: bx, y: by, z: bz + 12 * sc });
        cores.push(core);
    }
    for (let i = 0; i < 3; i++) {
        const a = (i * 120 + 25) * (Math.PI / 180);
        const l = s.cylinder("Leaf" + i, 210, 28);
        s.scaleAxes(l, new Vector3(1.25, 0.65, 1));
        s.at(l, { x: Math.cos(a) * 130, y: Math.sin(a) * 130, z: 10, rz: i * 120 + 25 });
        stems.push(l);
    }
    return s.group(
        name,
        mergePaint(stems, STEM, 0.8, 65),
        mergePaint(petalsA, petalColor, 0.58, 72),
        mergePaint(petalsB, petalColor2, 0.58, 72),
        mergePaint(cores, coreColor, 0.56, 72),
    );
}

// ---- Rocks, logs, reeds, lily pads, mushrooms, clouds ------------------------------------

function buildRockSmall(): s.Part {
    // Sculpted chiseled-yet-friendly storybook boulder with organic noise displacement
    const a = blob("Boulder", 1180, 1.2, 0.96, 0.72, 0, 0, 380);
    s.displace(a, 78, 420, { seed: 11, octaves: 2, step: 220 });
    const b = blob("Chip", 640, 1.02, 0.88, 0.68, 520, -240, 180);
    s.displace(b, 48, 280, { seed: 23, octaves: 2, step: 160 });
    return s.group("RockA", mergePaint([a], ROCK, 0.88, 36), mergePaint([b], ROCK_DARK, 0.9, 36));
}

function buildRockBig(): s.Part {
    const a = blob("Boulder", 2360, 1.15, 0.96, 0.8, 0, 0, 840);
    s.displace(a, 160, 780, { seed: 31, octaves: 2, step: 360 });
    const b = blob("BoulderB", 1560, 1.04, 0.98, 0.76, 1140, -400, 520);
    s.displace(b, 110, 540, { seed: 47, octaves: 2, step: 280 });
    const c = blob("BoulderC", 1260, 1.0, 1.02, 0.72, -820, 600, 400);
    s.displace(c, 90, 480, { seed: 59, octaves: 2, step: 260 });
    const moss = blob("Moss", 1040, 1.25, 1.0, 0.28, -100, -140, 1740);
    const moss2 = blob("MossB", 680, 1.15, 0.95, 0.26, 1080, -340, 1090);
    return s.group(
        "RockBig",
        mergePaint([a], ROCK, 0.88, 36),
        mergePaint([b], ROCK_DARK, 0.9, 36),
        mergePaint([c], ROCK_WARM, 0.88, 36),
        mergePaint([moss, moss2], MOSS, 0.84, 70),
    );
}

function buildLog(): s.Part {
    // Centred properly at X=0 (-1350..+1350) so moss sits flush AND matches its 3 colliders!
    const trunk = s.cylinder("Trunk", 520, 2700);
    s.soften(trunk, 45);
    s.at(trunk, { x: -1350, ry: 90, z: 240 });
    const stub = s.cone("Stub", 210, 520, 140);
    s.at(stub, { x: 260, y: 70, z: 390, ry: 22, rx: -14 });
    const bark = mergePaint([trunk, stub], BARK, 0.88, 65);

    // Warm cut wood ends
    const capA = s.cylinder("CapA", 450, 44);
    s.at(capA, { x: -1366, ry: 90, z: 240 });
    const capB = s.cylinder("CapB", 450, 44);
    s.at(capB, { x: 1322, ry: 90, z: 240 });
    const caps = mergePaint([capA, capB], LOG_END, 0.74, 60);

    // Snug mossy patches hugging the top of the log + cute tiny toadstool on the log
    const moss = mergePaint([
        blob("Moss1", 660, 1.25, 0.72, 0.22, -480, 20, 485),
        blob("Moss2", 520, 1.15, 0.72, 0.22, 620, -20, 482),
    ], MOSS, 0.84, 72);
    const tinyStem = paint(s.at(s.cylinder("LogMushStem", 74, 150), { x: -340, y: 30, z: 485 }), MUSH_STEM, 0.75);
    const tinyCap = paint(s.at(s.dome("LogMushCap", 220, 120), { x: -340, y: 30, z: 600 }), MUSH_CAP, 0.55);
    s.shade(tinyCap, 70);

    return s.group("Log", bark, caps, moss, tinyStem, tinyCap);
}

function buildReed(): s.Part {
    // Each cattail is built in local stalk space and rotated WITH its stalk so it never floats!
    const stalksA: s.Part[] = [];
    const stalksB: s.Part[] = [];
    const tails: s.Part[] = [];
    const spots: number[][] = [
        [0, 0, 1620, -7, 4, 1],
        [150, 95, 1380, 9, 10, 1],
        [-140, 110, 1520, 6, -11, 0],
        [75, -155, 1260, -10, 8, 1],
        [-155, -85, 1740, 8, -5, 0],
        [210, -45, 1140, 14, -8, 0],
    ];
    for (let i = 0; i < spots.length; i++) {
        const sp = spots[i] ?? [0, 0, 1500, 0, 0, 0];
        const x = sp[0] ?? 0, y = sp[1] ?? 0, h = sp[2] ?? 1500, ry = sp[3] ?? 0, rx = sp[4] ?? 0, hasTail = sp[5] ?? 0;
        const stalk = s.cone("Stalk" + i, 82, h, 28);
        s.at(stalk, { x: x, y: y, ry: ry, rx: rx });
        if (i % 2 === 0) stalksA.push(stalk);
        else stalksB.push(stalk);
        if (hasTail !== 0) {
            const zMid = h * 0.72;
            const rRadX = (rx * Math.PI) / 180;
            const rRadY = (ry * Math.PI) / 180;
            const tx = x + Math.sin(rRadY) * zMid;
            const ty = y - Math.sin(rRadX) * zMid;
            const tz = Math.cos(rRadY) * Math.cos(rRadX) * zMid;
            const tail = s.cylinder("Cattail" + i, 122, 340);
            s.fillet(tail, 36, "top");
            s.fillet(tail, 36, "bottom");
            s.at(tail, { x: tx, y: ty, z: tz - 170, rx: rx, ry: ry });
            tails.push(tail);
        }
    }
    return s.group(
        "Reed",
        mergePaint(stalksA, REED, 0.8, 65),
        mergePaint(stalksB, REED_LIGHT, 0.8, 65),
        mergePaint(tails, CATTAIL, 0.85, 70),
    );
}

function buildLilyPad(): s.Part {
    // Classic notched lily pad pair + lotus blossom
    const pad = s.cylinder("Pad", 800, 32);
    s.soften(pad, 12);
    s.cut(pad, s.at(s.wedge("Notch", 380, 480, 100, 0), { x: 240, y: 0, z: -20, rz: -90 }));
    s.shade(pad, 55);
    paint(pad, PAD, 0.65);

    const pad2 = s.cylinder("Pad2", 520, 28);
    s.soften(pad2, 10);
    s.at(pad2, { x: 440, y: 340, z: -4 });
    s.shade(pad2, 55);
    paint(pad2, PAD_LIGHT, 0.65);

    const outerP: s.Part[] = [];
    const innerP: s.Part[] = [];
    for (let i = 0; i < 6; i++) {
        const a = (i * 60 * Math.PI) / 180;
        outerP.push(blob("LP" + i, 230, 1.05, 0.62, 0.48, Math.cos(a) * 125 - 50, Math.sin(a) * 125, 86));
        const a2 = ((i * 60 + 30) * Math.PI) / 180;
        innerP.push(blob("LI" + i, 170, 0.95, 0.6, 0.56, Math.cos(a2) * 80 - 50, Math.sin(a2) * 80, 114));
    }
    const core = mergePaint([blob("Core", 145, 1.0, 1.0, 0.82, -50, 0, 128)], FLOWER_SUN, 0.55, 75);
    return s.group(
        "LilyPad",
        pad,
        pad2,
        mergePaint(outerP, FLOWER_PINK, 0.55, 75),
        mergePaint(innerP, PETAL_WHITE, 0.55, 75),
        core,
    );
}

function buildMushroom(): s.Part {
    // Cozy cluster of 2 storybook spotted mushrooms (one big, one small buddy)
    const stems = mergePaint([
        s.soften(s.cylinder("StemA", 230, 380), 36),
        s.at(s.soften(s.cylinder("StemB", 140, 240), 22), { x: 340, y: 180, ry: 12 }),
    ], MUSH_STEM, 0.74, 70);
    const capA = s.at(s.dome("CapA", 680, 390), { z: 300 });
    const capB = s.at(s.dome("CapB", 420, 240), { x: 370, y: 180, z: 200, ry: 12 });
    const caps = mergePaint([capA], MUSH_CAP, 0.5, 72);
    const cap2 = mergePaint([capB], MUSH_CAP2, 0.5, 72);

    const dots: s.Part[] = [];
    const dSpots: number[][] = [
        [0, 0, 650, 130], [210, 120, 525, 115], [-230, 90, 505, 120],
        [60, -230, 505, 115], [-120, -160, 595, 110],
        [370, 180, 420, 88], [490, 250, 340, 76], [260, 120, 355, 74],
    ];
    for (let i = 0; i < dSpots.length; i++) {
        const d = dSpots[i] ?? [0, 0, 500, 100];
        dots.push(blob("Dot" + i, d[3] ?? 110, 1.0, 1.0, 0.55, d[0] ?? 0, d[1] ?? 0, d[2] ?? 500));
    }
    return s.group("Mushroom", stems, caps, cap2, mergePaint(dots, MUSH_DOT, 0.58, 72));
}

function buildCloud(): s.Part {
    // Soft puffy cumulus cloud, smooth-shaded so it glows softly in the morning sky
    const main = mergePaint([
        blob("PuffA", 3600, 1.32, 1.0, 0.58, 0, 0, 0),
        blob("PuffB", 2700, 1.18, 1.0, 0.62, -1650, 220, 140),
        blob("PuffC", 2750, 1.14, 1.0, 0.58, 1700, -180, 120),
        blob("PuffD", 2300, 1.05, 0.96, 0.68, 420, 140, 620),
        blob("PuffE", 1900, 1.0, 0.96, 0.64, -760, -160, 520),
    ], CLOUD, 0.96, 85);
    const belly = mergePaint([
        blob("Under", 3400, 1.4, 1.02, 0.3, 0, 0, -420),
    ], CLOUD_SHADE, 0.98, 85);
    return s.group("Cloud", main, belly);
}

// ---- NEW Landmarks, Shore & Underwater Props ---------------------------------------------

function buildDock(): s.Part {
    // Chunky wooden storybook lakeside dock (4.6 m long along +X, 2.5 m wide, deck at Z = 420 mm)
    const posts: s.Part[] = [];
    const postXs: number[] = [-1800, -400, 1000, 2300];
    const postYs: number[] = [-1080, 1080];
    for (const px of postXs) {
        for (const py of postYs) {
            const topH = px === 2300 ? 1160 : 880;
            const p = s.cylinder("Post", 260, topH + 1600);
            s.fillet(p, 24, "top");
            s.at(p, { x: px, y: py, z: -1600 });
            posts.push(p);
        }
    }
    // Side stringer beams
    for (const py of [-960, 960]) {
        const beam = s.box("Beam", 4500, 180, 180);
        s.at(beam, { x: 250, y: py, z: 220 });
        posts.push(beam);
    }
    const postM = mergePaint(posts, WOOD_POST, 0.86, 50);

    // Deck planks (alternating warm wood tones with slight gaps)
    const planksA: s.Part[] = [];
    const planksB: s.Part[] = [];
    for (let i = 0; i < 11; i++) {
        const px = -1950 + i * 440;
        const pl = s.box("Plank" + i, 370, 2420, 110);
        s.soften(pl, 24, 35);
        s.at(pl, { x: px, z: 360 + (i % 2) * 8 });
        if (i % 2 === 0) planksA.push(pl);
        else planksB.push(pl);
    }
    const deckA = mergePaint(planksA, WOOD_PLANK, 0.82, 40);
    const deckB = mergePaint(planksB, WOOD_LIGHT, 0.82, 40);

    // Rope coil ties around front mooring posts
    const ropes: s.Part[] = [];
    for (const py of [-1080, 1080]) {
        for (let k = 0; k < 3; k++) {
            ropes.push(s.at(s.torus("Rope", 285, 48), { x: 2300, y: py, z: 760 + k * 54 }));
        }
    }
    const ropeM = mergePaint(ropes, ROPE, 0.86, 70);

    // Cozy warm harbour lantern on the front-right post
    const lBase = s.at(s.cylinder("LanternBase", 320, 70), { x: 2300, y: -1080, z: 1150 });
    const lCap = s.at(s.cone("LanternCap", 400, 210, 80), { x: 2300, y: -1080, z: 1500 });
    const lanternMetal = mergePaint([lBase, lCap], LANTERN_CAP, 0.55, 50);
    const lGlow = s.at(s.cylinder("LanternGlow", 240, 310), { x: 2300, y: -1080, z: 1210 });
    s.shade(lGlow, 70);
    s.material(lGlow, "plastic", { color: LANTERN_GLOW, roughness: 0.25, emission: 1.5 });

    return s.group("Dock", postM, deckA, deckB, ropeM, lanternMetal, lGlow);
}

function buildStoneArch(): s.Part {
    // Cozy mossy storybook stone arch framing the forest grove (wide walk-through opening ~3.8m)
    const stonesA: s.Part[] = [];
    const stonesB: s.Part[] = [];
    // Chunky carved warm-stone pillar & keystone blocks (no round snowballs!)
    const blockSpecs: number[][] = [
        // Left pillar (x, y, z, w, d, h, ry, colorIdx)
        [-2150, 0, 0, 1280, 1180, 920, 6, 0],
        [-2020, 40, 860, 1120, 1060, 880, -8, 1],
        [-1740, -30, 1680, 1080, 1020, 820, -20, 0],
        // Right pillar
        [2150, 0, 0, 1300, 1180, 940, -6, 1],
        [2020, -40, 880, 1140, 1060, 860, 8, 0],
        [1740, 30, 1680, 1080, 1020, 820, 20, 1],
        // Arch voussoirs + wide mossy keystone lintel
        [-1020, 0, 2360, 1160, 1020, 760, -28, 1],
        [1020, 0, 2360, 1160, 1020, 760, 28, 0],
        [0, 0, 2660, 1380, 1120, 820, 0, 0],
    ];
    for (let i = 0; i < blockSpecs.length; i++) {
        const sp = blockSpecs[i] ?? [0, 0, 0, 1000, 1000, 800, 0, 0];
        const b = s.box("ArchStone" + i, sp[3] ?? 1000, sp[4] ?? 1000, sp[5] ?? 800);
        s.soften(b, 180, 30);
        s.displace(b, 62, 460, { seed: 70 + i * 9, octaves: 2, step: 280 });
        s.at(b, { x: sp[0] ?? 0, y: sp[1] ?? 0, z: sp[2] ?? 0, ry: sp[6] ?? 0 });
        if ((sp[7] ?? 0) === 0) stonesA.push(b);
        else stonesB.push(b);
    }
    const moss = mergePaint([
        blob("ArchMossTop", 1560, 1.35, 0.9, 0.28, 0, 0, 3440),
        blob("ArchMossL", 1040, 1.2, 0.88, 0.26, -1180, 30, 3060),
        blob("ArchMossR", 1040, 1.2, 0.88, 0.26, 1180, -30, 3060),
        blob("ArchMossBaseL", 780, 1.2, 0.9, 0.35, -2420, 360, 180),
        blob("ArchMossBaseR", 780, 1.2, 0.9, 0.35, 2420, -340, 180),
    ], MOSS_LIGHT, 0.82, 72);

    // Warm little stone flowers & glowing lantern tucked under the keystone
    const chain = paint(s.at(s.cylinder("ArchChain", 48, 280), { z: 2420 }), LANTERN_CAP, 0.55);
    const lCap = paint(s.at(s.cone("ArchLCap", 340, 160, 60), { z: 2340 }), LANTERN_CAP, 0.55);
    const lGlow = s.at(s.cylinder("ArchLGlow", 210, 260), { z: 2100 });
    s.shade(lGlow, 70);
    s.material(lGlow, "plastic", { color: LANTERN_GLOW, roughness: 0.25, emission: 1.5 });

    return s.group(
        "StoneArch",
        mergePaint(stonesA, ROCK_WARM, 0.86, 34),
        mergePaint(stonesB, 0x8f8c84, 0.88, 34),
        moss,
        chain,
        lCap,
        lGlow,
    );
}

function buildSignpost(): s.Part {
    // Cheerful toy wooden trail signpost with two painted directional arrows (lake blue, forest green)
    const post = s.cylinder("Post", 190, 1850);
    s.fillet(post, 28, "top");
    const base = s.cylinder("BaseRock", 420, 140);
    s.soften(base, 40);
    const wood = mergePaint([post], WOOD_POST, 0.86, 60);
    const stone = mergePaint([base], ROCK, 0.88, 45);

    const arrowProfile = s.poly([
        new Vector2(-480, -140),
        new Vector2(280, -140),
        new Vector2(540, 0),
        new Vector2(280, 140),
        new Vector2(-480, 140),
    ], 24);
    const boardA = s.extrude("BoardA", arrowProfile, 64, { both: true });
    s.soften(boardA, 14);
    s.at(boardA, { rx: 90, x: 40, y: -96, z: 1460, rz: 18 });
    paint(boardA, 0x4dbfe3, 0.55); // Lake arrow (cheerful cyan-blue)

    const boardB = s.extrude("BoardB", arrowProfile, 64, { both: true });
    s.soften(boardB, 14);
    s.at(boardB, { rx: 90, x: -40, y: 96, z: 1180, rz: 164 });
    paint(boardB, 0x6ac758, 0.55); // Forest arrow (leafy green)

    return s.group("Signpost", stone, wood, boardA, boardB);
}

function buildSteppingStone(): s.Part {
    // Smooth warm river stepping stone pair
    const a = s.cylinder("StepA", 920, 150);
    s.soften(a, 54);
    s.scaleAxes(a, new Vector3(1.12, 0.88, 1));
    s.at(a, { z: -20 });
    const b = s.cylinder("StepB", 540, 120);
    s.soften(b, 42);
    s.at(b, { x: 640, y: 240, z: -25 });
    return s.group("SteppingStone", mergePaint([a], ROCK_WARM, 0.86, 52), mergePaint([b], ROCK, 0.88, 52));
}

function buildPebbleCluster(): s.Part {
    // Cluster of smooth colourful shore / lakebed river pebbles
    const a = mergePaint([
        blob("Peb0", 360, 1.25, 0.92, 0.52, 0, 0, 70),
        blob("Peb1", 260, 1.15, 0.95, 0.5, 340, 180, 50),
        blob("Peb2", 220, 1.1, 1.0, 0.55, -240, 260, 45),
    ], ROCK_WARM, 0.82, 70);
    const b = mergePaint([
        blob("Peb3", 280, 1.2, 0.88, 0.52, -260, -190, 55),
        blob("Peb4", 200, 1.05, 0.95, 0.5, 220, -240, 40),
    ], ROCK, 0.84, 70);
    return s.group("PebbleCluster", a, b);
}

function buildSeaweed(): s.Part {
    // Lush underwater kelp/seaweed cluster with wavy ribbons rising 1.4-2.2m from lake bed
    const frondsA: s.Part[] = [];
    const frondsB: s.Part[] = [];
    const specs: number[][] = [
        [0, 0, 2100, 0],
        [240, 140, 1650, 72],
        [-220, 180, 1850, 148],
        [-180, -200, 1450, 226],
        [210, -170, 1750, 302],
    ];
    for (let i = 0; i < specs.length; i++) {
        const sp = specs[i] ?? [0, 0, 1700, 0];
        const x = sp[0] ?? 0, y = sp[1] ?? 0, h = sp[2] ?? 1700, deg = sp[3] ?? 0;
        const r = (deg * Math.PI) / 180;
        const dx = Math.cos(r);
        const dy = Math.sin(r);
        const w = s.wire("Kelp" + i, openPath([
            new Vector3(x, y, -30),
            new Vector3(x + dx * 180, y + dy * 180, h * 0.34),
            new Vector3(x - dx * 140, y - dy * 140, h * 0.68),
            new Vector3(x + dx * 120, y + dy * 120, h),
        ]), { diameters: [[0, 160], [0.35, 220], [0.7, 160], [1, 20]], tip: "round" });
        s.scaleAxes(w, new Vector3(1, 0.45, 1));
        if (i % 2 === 0) frondsA.push(w);
        else frondsB.push(w);
    }
    return s.group("Seaweed", mergePaint(frondsA, SEAWEED_A, 0.65, 70), mergePaint(frondsB, SEAWEED_B, 0.65, 70));
}

function buildCoralRock(): s.Part {
    // Colorful friendly underwater reef rock with tubular toy coral branches!
    const rock = blob("ReefBase", 1500, 1.18, 0.96, 0.64, 0, 0, 420);
    s.displace(rock, 90, 480, { seed: 91, octaves: 2, step: 260 });
    const base = mergePaint([rock], ROCK_DARK, 0.86, 40);

    const pinkBranches: s.Part[] = [
        s.wire("CorA", openPath([new Vector3(-180, -80, 620), new Vector3(-280, -140, 1080), new Vector3(-420, -180, 1460)]), { diameters: [[0, 180], [0.6, 150], [1, 120]], tip: "round" }),
        s.wire("CorB", openPath([new Vector3(-240, -100, 940), new Vector3(-40, -240, 1340)]), { diameters: [[0, 140], [1, 110]], tip: "round" }),
    ];
    const orangeBranches: s.Part[] = [
        s.wire("CorC", openPath([new Vector3(240, 120, 580), new Vector3(340, 220, 1020), new Vector3(440, 260, 1320)]), { diameters: [[0, 160], [0.55, 140], [1, 115]], tip: "round" }),
        s.wire("CorD", openPath([new Vector3(300, 160, 880), new Vector3(140, 320, 1220)]), { diameters: [[0, 135], [1, 105]], tip: "round" }),
    ];
    const purpBuds: s.Part[] = [
        blob("BudA", 320, 1, 1, 0.9, 60, -260, 740),
        blob("BudB", 260, 1, 1, 0.9, -120, 280, 720),
    ];

    return s.group(
        "CoralRock",
        base,
        mergePaint(pinkBranches, CORAL_PINK, 0.52, 72),
        mergePaint(orangeBranches, CORAL_ORANGE, 0.52, 72),
        mergePaint(purpBuds, CORAL_PURP, 0.52, 72),
    );
}

function buildHeartProp(): s.Part {
    // Chunky glossy 3D toy heart for creature discovery & petting bursts!
    const outline = s.poly([
        new Vector2(0, -170),
        new Vector2(-150, -30),
        new Vector2(-180, 85),
        new Vector2(-105, 165),
        new Vector2(0, 95),
        new Vector2(105, 165),
        new Vector2(180, 85),
        new Vector2(150, -30),
    ], 42);
    const heart = s.extrude("HeartMesh", outline, 90, { both: true });
    s.soften(heart, 34, 30);
    s.at(heart, { rx: 90, z: 170 });
    s.shade(heart, 72);
    paint(heart, HEART_PINK, 0.25);
    return s.group("HeartProp", heart);
}

function buildStarProp(): s.Part {
    // Chunky glossy 3D gold star for happy bursts!
    const pts: Vector2[] = [];
    for (let i = 0; i < 10; i++) {
        const a = (i * 36 + 90) * (Math.PI / 180);
        const r = i % 2 === 0 ? 170 : 78;
        pts.push(new Vector2(Math.cos(a) * r, Math.sin(a) * r));
    }
    const star = s.extrude("StarMesh", s.poly(pts, 18), 72, { both: true });
    s.soften(star, 14, 30);
    s.at(star, { rx: 90, z: 170 });
    s.shade(star, 70);
    paint(star, STAR_GOLD, 0.24);
    return s.group("StarProp", star);
}

function buildButterfly(): s.Part {
    // Cheerful low-poly butterfly with hinged WingL / WingR children for fluttering animation
    const body = mergePaint([
        blob("Body", 72, 2.2, 0.55, 0.55, 0, 0, 0),
    ], BUTT_BODY, 0.5, 70);
    const wingShape = s.poly([
        new Vector2(0, 0),
        new Vector2(120, 95),
        new Vector2(160, 210),
        new Vector2(65, 255),
        new Vector2(-15, 155),
        new Vector2(-110, 200),
        new Vector2(-135, 110),
        new Vector2(-55, 25),
    ], 24);
    const wR = s.extrude("WingRMesh", wingShape, 14, { both: true });
    s.shade(wR, 70);
    paint(wR, BUTT_WING, 0.45);
    const dotR = paint(blob("DotR", 75, 1.0, 1.0, 0.35, 72, 162, 10), BUTT_ACCENT, 0.45);
    const wingR = s.group("WingR", wR, dotR);

    const wingShapeL = s.poly([
        new Vector2(0, 0),
        new Vector2(-55, -25),
        new Vector2(-135, -110),
        new Vector2(-110, -200),
        new Vector2(-15, -155),
        new Vector2(65, -255),
        new Vector2(160, -210),
        new Vector2(120, -95),
    ], 24);
    const wL = s.extrude("WingLMesh", wingShapeL, 14, { both: true });
    s.shade(wL, 70);
    paint(wL, BUTT_WING, 0.45);
    const dotL = paint(blob("DotL", 75, 1.0, 1.0, 0.35, 72, -162, 10), BUTT_ACCENT, 0.45);
    const wingL = s.group("WingL", wL, dotL);

    return s.group("Butterfly", body, wingL, wingR);
}

function buildSnackBerry(): s.Part {
    // Pickable berry bunch (Snack Time): three glossy red berries with a leaf.
    const berries = mergePaint([
        blob("BerryA", 130, 1, 1, 1, 0, 0, 74),
        blob("BerryB", 108, 1, 1, 1, 84, 14, 66),
        blob("BerryC", 104, 1, 1, 1, -78, 12, 64),
    ], 0xe8455a, 0.3, 70);
    const leaf = mergePaint([
        blob("BerryLeaf", 120, 1.35, 0.34, 0.7, 2, 0, 148),
    ], 0x4ca64a, 0.4, 70);
    return s.group("SnackBerry", berries, leaf);
}

function buildSnackLeaf(): s.Part {
    // Pickable leafy greens bundle (Snack Time).
    const leaves = mergePaint([
        blob("LeafA", 150, 1.5, 0.34, 0.62, 0, 0, 46),
        blob("LeafB", 130, 1.3, 0.32, 0.58, 42, 30, 84),
        blob("LeafC", 124, 1.25, 0.3, 0.56, -44, -26, 78),
    ], 0x6dc756, 0.36, 70);
    const stem = mergePaint([
        blob("LeafStem", 70, 0.34, 0.34, 1.5, -30, 0, 96),
    ], 0x8b5a3c, 0.6, 70);
    return s.group("SnackLeaf", leaves, stem);
}

function buildSnackFish(): s.Part {
    // Pickable little fish (Snack Time).
    const body = mergePaint([
        blob("FishBody", 150, 1.5, 0.5, 0.72, 0, 0, 54),
        blob("FishBelly", 120, 1.25, 0.46, 0.5, 4, 0, 34),
    ], 0x62b6e0, 0.3, 70);
    const tail = mergePaint([
        blob("FishTail", 92, 0.55, 0.36, 1.2, -112, 0, 56),
    ], 0x3b8fd0, 0.3, 70);
    const fin = mergePaint([
        blob("FishFin", 70, 0.7, 0.26, 0.8, 8, 0, 104),
    ], 0xffd645, 0.3, 70);
    return s.group("SnackFish", body, tail, fin);
}

function buildBallToy(): s.Part {
    // Bouncy play ball for fetch (gold with red and cyan bands).
    const core = mergePaint([blob("BallCore", 250, 1, 1, 1, 0, 0, 125)], 0xffd645, 0.34, 70);
    const bandA = mergePaint([blob("BallBandA", 256, 1, 1, 0.36, 0, 0, 125)], 0xeb524b, 0.34, 70);
    const bandB = mergePaint([blob("BallBandB", 256, 0.36, 1, 1, 0, 0, 125)], 0x3cb8dc, 0.34, 70);
    return s.group("BallToy", core, bandA, bandB);
}

function buildNest(): s.Part {
    // Cozy woven nest bed for the Dino Home meadow (world.ts tints the cushion per dino species).
    const rim = s.torus("NestRim", 1000, 240);
    s.at(rim, { z: 110 });
    const rim2 = s.torus("NestRimTwist", 780, 150);
    s.at(rim2, { z: 40 });
    const straw = mergePaint([rim, rim2], 0xdcb45c, 0.82, 70);
    const cushion = blob("NestCushion", 740, 1, 1, 0.44, 0, 0, 310);
    s.shade(cushion, 70);
    paint(cushion, 0x3cb8dc, 0.34);
    const pillow = blob("NestPillow", 330, 1.1, 0.72, 0.5, 225, -140, 386);
    const soft = mergePaint([pillow], 0xfaf0d6, 0.42, 70);
    return s.group("Nest", straw, cushion, soft);
}

function buildSnackBowl(): s.Part {
    // Wooden snack bowl brimming with berries, leaves and a little fish for the Dino Home.
    const bowl = blob("BowlBody", 620, 1, 1, 0.42, 0, 0, 250);
    const rim = s.torus("BowlRim", 600, 95);
    s.at(rim, { z: 235 });
    const wood = mergePaint([bowl, rim], 0xb87a4e, 0.78, 70);
    const inside = blob("BowlFill", 490, 1, 1, 0.14, 0, 0, 258);
    s.shade(inside, 70);
    paint(inside, 0xf6e3c2, 0.5);
    const berries = mergePaint([
        blob("SnackB1", 150, 1, 1, 1, 90, 40, 330),
        blob("SnackB2", 140, 1, 1, 1, -80, 55, 328),
        blob("SnackB3", 130, 1, 1, 1, 10, -85, 326),
    ], 0xe8455a, 0.3, 70);
    const leaves = mergePaint([
        blob("SnackL1", 170, 1.3, 0.45, 0.55, -30, -40, 344),
    ], 0x6dc756, 0.36, 70);
    const fish = mergePaint([
        blob("SnackF1", 190, 1.45, 0.5, 0.55, 30, 70, 342),
    ], 0x62b6e0, 0.3, 70);
    return s.group("SnackBowl", wood, inside, berries, leaves, fish);
}

function build(): s.Part {
    return s.group(
        "Nature",
        buildTreeRound(),
        buildTreePine(),
        buildTreeBirch(),
        buildTreeBlossom(),
        buildBush(false),
        buildBush(true),
        buildFern(),
        buildGrass(),
        buildRockSmall(),
        buildRockBig(),
        buildLog(),
        buildReed(),
        buildLilyPad(),
        buildFlowerCluster("FlowerPink", FLOWER_PINK, FLOWER_PINK2, FLOWER_SUN),
        buildFlowerCluster("FlowerSun", FLOWER_SUN, FLOWER_SUN2, FLOWER_CORE),
        buildFlowerCluster("FlowerWhite", PETAL_WHITE, PETAL_LAV, FLOWER_SUN),
        buildMushroom(),
        buildCloud(),
        buildDock(),
        buildStoneArch(),
        buildSignpost(),
        buildSteppingStone(),
        buildPebbleCluster(),
        buildSeaweed(),
        buildCoralRock(),
        buildHeartProp(),
        buildStarProp(),
        buildButterfly(),
        buildSnackBerry(),
        buildSnackLeaf(),
        buildSnackFish(),
        buildBallToy(),
        buildNest(),
        buildSnackBowl(),
    );
}

export default function bake(): Object3D {
    s.detail(8);
    const nature = build();
    return nature.mesh;
}
