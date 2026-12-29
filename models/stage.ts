// Cozy sunlit playroom workbench stage: warm beveled oak tabletop, stitched fabric play mat,
// molded screwdriver pad, striped wallpaper back wall with wainscoting & framed dino posters,
// painted wooden blocks with pips, crayon cup, potted toy succulent, spare-bolt saucer, and chunky pencil.
import { Object3D, Vector3 } from "three";
import * as s from "clay/modeling";

const WOOD = 0xc59366;
const WOOD_DARK = 0x9e6c44;
const WOOD_LIGHT = 0xddb68e;
const CREAM_TRIM = 0xf8f0e1;
const WALL_BASE = 0xe9f3f7;
const MAT_BORDER = 0xfbf3e4;
const MAT_TOP = 0xedd5ab;
const TOOL_PAD = 0xf6d88a;
const TOOL_RIM = 0xe5b855;
const PINK = 0xf28ba3;
const YELLOW = 0xf7c64b;
const GREEN = 0x82cc82;
const CYAN = 0x5cc0e2;
const CORAL = 0xf06e5d;
const ORANGE = 0xf6984b;
const PURPLE = 0xa989e8;
const TERRACOTTA = 0xd97d56;
const SOIL = 0x694935;
const LEAF_A = 0x7cb678;
const LEAF_B = 0x98cc84;
const ERASER = 0xf498ab;
const FERULE = 0xc8ced4;
const LEAD = 0x3b444f;

function paint(part: s.Part, kind: string, color: number, roughness: number): s.Part {
    s.material(part, kind, { color: color, roughness: roughness });
    return part;
}

function block(name: string, size: number, x: number, y: number, z: number, rz: number, color: number, pipColor: number, radius: number): s.Part {
    const cube = s.box(name, size, size, size);
    s.soften(cube, radius, 30);
    paint(cube, "plastic", color, 0.36);
    const pip = s.at(s.cylinder(name + "Pip", size * 0.42, size * 0.08), { z: size * 0.96 });
    s.fillet(pip, size * 0.04, "top");
    paint(pip, "plastic", pipColor, 0.3);
    const g = s.group(name, cube, pip);
    return s.at(g, { x: x, y: y, z: z, rz: rz });
}

function buildCrayon(name: string, bodyColor: number, wrapperColor: number, x: number, y: number, z: number, rx: number, ry: number, rz: number): s.Part {
    const body = s.cylinder(name + "Body", 92, 420);
    s.fillet(body, 10, "bottom");
    paint(body, "plastic", bodyColor, 0.38);
    const band = s.at(s.cylinder(name + "Band", 96, 200), { z: 90 });
    paint(band, "fabric", wrapperColor, 0.65);
    const tip = s.at(s.cone(name + "Tip", 90, 128, 22), { z: 420 });
    s.fillet(tip, 8, "top");
    paint(tip, "plastic", bodyColor, 0.36);
    const g = s.group(name, body, band, tip);
    return s.at(g, { x: x, y: y, z: z, rx: rx, ry: ry, rz: rz });
}

function buildCrayonCup(x: number, y: number, z: number): s.Part {
    const cup = s.tube("PropCup", 440, 356, 460);
    s.soften(cup, 22, 30);
    paint(cup, "wood", WOOD_LIGHT, 0.62);
    const bottom = s.cylinder("PropCupBase", 420, 44);
    paint(bottom, "wood", WOOD_DARK, 0.68);
    const rim = s.at(s.torus("PropCupRim", 400, 42), { z: 446 });
    paint(rim, "wood", WOOD_LIGHT, 0.58);

    const crayons: s.Part[] = [
        buildCrayon("PropCrayonRed", CORAL, CREAM_TRIM, -76, 40, 80, -8, -14, 15),
        buildCrayon("PropCrayonYellow", YELLOW, CREAM_TRIM, 68, -50, 95, 10, 16, -20),
        buildCrayon("PropCrayonBlue", CYAN, CREAM_TRIM, 32, 74, 105, -12, 8, 40),
        buildCrayon("PropCrayonGreen", GREEN, CREAM_TRIM, -56, -70, 92, 12, -10, -10),
        buildCrayon("PropCrayonPurple", PURPLE, CREAM_TRIM, 0, 0, 125, -4, 4, 8),
    ];
    const g = s.group("PropCrayonCup", cup, bottom, rim, ...crayons);
    return s.at(g, { x: x, y: y, z: z });
}

function buildSucculent(x: number, y: number, z: number): s.Part {
    const pot = s.cone("PropPot", 380, 360, 500);
    s.fillet(pot, 18, "bottom");
    paint(pot, "ceramic", TERRACOTTA, 0.72);
    const rim = s.at(s.cylinder("PropPotRim", 548, 86), { z: 300 });
    s.soften(rim, 22, 30);
    paint(rim, "ceramic", TERRACOTTA, 0.7);
    const soil = s.at(s.cylinder("PropPotSoil", 460, 40), { z: 336 });
    paint(soil, "soil", SOIL, 0.92);

    const parts: s.Part[] = [pot, rim, soil];
    // Plump rounded toy succulent rosette leaves
    const lowerCount = 7;
    for (let i = 0; i < lowerCount; i++) {
        const deg = (i * 360) / lowerCount;
        const rad = (deg * Math.PI) / 180;
        const leaf = s.sphere("PropLeaf", 170);
        s.scaleAxes(leaf, new Vector3(1.35, 0.78, 0.65));
        s.at(leaf, { x: Math.cos(rad) * 145, y: Math.sin(rad) * 145, z: 365, rx: 0, ry: -24, rz: deg });
        paint(leaf, "plastic", LEAF_A, 0.42);
        parts.push(leaf);
    }
    const upperCount = 5;
    for (let i = 0; i < upperCount; i++) {
        const deg = (i * 360) / upperCount + 30;
        const rad = (deg * Math.PI) / 180;
        const leaf = s.sphere("PropLeafTop", 136);
        s.scaleAxes(leaf, new Vector3(1.25, 0.72, 0.68));
        s.at(leaf, { x: Math.cos(rad) * 84, y: Math.sin(rad) * 84, z: 424, rx: 0, ry: -46, rz: deg });
        paint(leaf, "plastic", LEAF_B, 0.4);
        parts.push(leaf);
    }
    const center = s.at(s.sphere("PropLeafBud", 104), { z: 454 });
    paint(center, "plastic", 0xb6db98, 0.38);
    parts.push(center);

    return s.at(s.group("PropPlant", ...parts), { x: x, y: y, z: z });
}

function buildSpareBoltSaucer(x: number, y: number, z: number): s.Part {
    const saucer = s.cylinder("PropSaucer", 680, 56);
    s.soften(saucer, 22, 30);
    paint(saucer, "wood", WOOD_LIGHT, 0.62);
    const rim = s.at(s.torus("PropSaucerRim", 640, 48), { z: 28 });
    paint(rim, "wood", WOOD_LIGHT, 0.56);
    const inner = s.at(s.cylinder("PropSaucerIn", 540, 14), { z: 44 });
    paint(inner, "fabric", CREAM_TRIM, 0.85);

    const bolts: s.Part[] = [];
    const specs: number[][] = [
        [-130, -70, 0, PINK],
        [140, -50, 22, 0xede291],
        [0, 130, -14, CYAN],
    ];
    for (let i = 0; i < specs.length; i++) {
        const sp = specs[i] ?? [0, 0, 0, PINK];
        const bx = sp[0] ?? 0, by = sp[1] ?? 0, brz = sp[2] ?? 0, col = sp[3] ?? PINK;
        const head = s.cylinder("PropBolt" + i, 170, 56);
        s.fillet(head, 12, "top");
        const cutA = s.at(s.box("CutA", 110, 26, 36), { z: 36 });
        const cutB = s.at(s.box("CutB", 26, 110, 36), { z: 36 });
        s.cut(head, cutA, cutB);
        paint(head, "plastic", col, 0.25);
        s.at(head, { x: bx, y: by, z: 54, rz: brz });
        bolts.push(head);
    }
    return s.at(s.group("PropBoltTray", saucer, rim, inner, ...bolts), { x: x, y: y, z: z });
}

function buildPencil(x: number, y: number, z: number, rz: number): s.Part {
    const shaft = s.cylinder("PropPencilShaft", 96, 1080);
    paint(shaft, "plastic", YELLOW, 0.36);
    const ferrule = s.at(s.cylinder("PropPencilFer", 100, 110), { z: -108 });
    paint(ferrule, "metal", FERULE, 0.34);
    const eraser = s.at(s.cylinder("PropPencilEr", 94, 108), { z: -206 });
    s.fillet(eraser, 28, "bottom");
    paint(eraser, "plastic", ERASER, 0.65);
    const woodTip = s.at(s.cone("PropPencilCone", 96, 180, 32), { z: 1080 });
    paint(woodTip, "wood", 0xe8c79e, 0.72);
    const lead = s.at(s.cone("PropPencilLead", 32, 60, 0), { z: 1200 });
    paint(lead, "plastic", LEAD, 0.5);
    const g = s.group("PropPencil", shaft, ferrule, eraser, woodTip, lead);
    return s.at(g, { x: x, y: y, z: z, ry: 90, rz: rz });
}

function buildFramedPoster(name: string, artName: string, w: number, h: number, x: number, y: number, z: number): s.Part {
    const frameW = w + 160;
    const frameH = h + 160;
    const outer = s.box(name + "Frame", frameW, 90, frameH);
    s.soften(outer, 24, 30);
    paint(outer, "wood", WOOD_LIGHT, 0.6);
    const mat = s.at(s.box(name + "Mat", w + 64, 24, h + 64), { y: -40, z: 48 });
    paint(mat, "fabric", CREAM_TRIM, 0.85);
    const art = s.at(s.box(artName, w, 16, h), { y: -50, z: 80 });
    paint(art, "fabric", 0xffffff, 0.88);
    return s.at(s.group(name, outer, mat, art), { x: x, y: y, z: z });
}

function buildBunting(y: number, z: number): s.Part {
    const parts: s.Part[] = [];
    const colors: number[] = [PINK, YELLOW, CYAN, GREEN, ORANGE, PINK, YELLOW, CYAN, GREEN];
    const ropeMade = s.spline([
        new Vector3(-6200, y, z + 680),
        new Vector3(-2800, y, z + 40),
        new Vector3(0, y, z - 80),
        new Vector3(2800, y, z + 40),
        new Vector3(6200, y, z + 680),
    ]);
    if (!(ropeMade instanceof s.Path)) {
        throw new Error("Expected open spline for bunting rope");
    }
    const rope = s.wire("PropRope", ropeMade, { diameter: 36 });
    paint(rope, "fabric", WOOD_DARK, 0.78);
    parts.push(rope);

    for (let i = 0; i < colors.length; i++) {
        const u = (i + 1) / (colors.length + 1);
        const fx = -5200 + u * 10400;
        const norm = fx / 6200;
        const fz = z - 80 + norm * norm * 720;
        const flag = s.cone("PropFlag" + i, 440, 520, 14);
        s.scaleAxes(flag, new Vector3(1.0, 0.14, 1.0));
        s.at(flag, { x: fx, y: y - 20, z: fz - 12, rx: 180 });
        paint(flag, "fabric", colors[i] ?? YELLOW, 0.72);
        parts.push(flag);
    }
    return s.group("PropBunting", ...parts);
}

export default function bake(): Object3D {
    s.detail(28);

    // Warm oak tabletop slab with visible thickness and beveled edge; top sits at Z = -40 mm.
    const table = s.extrude("TableTop", s.rect(19000, 9200, 620), 420);
    s.soften(table, 60, 30);
    s.at(table, { y: -300, z: -460 });
    paint(table, "wood", WOOD, 0.62);

    // Front dark wooden apron band under the tabletop for solid furniture feel
    const apron = s.extrude("TableApron", s.rect(18200, 8400, 420), 900);
    s.at(apron, { y: -300, z: -1360 });
    paint(apron, "wood", WOOD_DARK, 0.78);

    // Playroom back wall (model +Y = Three.js -Z behind the table)
    const wall = s.box("WallUpper", 36000, 180, 11000);
    s.at(wall, { y: 4380, z: -500 });
    paint(wall, "fabric", WALL_BASE, 0.92);

    // Cream wooden wainscoting paneling along the lower wall behind the desk
    const wainscot = s.box("WallWainscot", 36000, 220, 1500);
    s.at(wainscot, { y: 4340, z: -400 });
    paint(wainscot, "wood", CREAM_TRIM, 0.65);

    // Chair rail ledge capping the wainscoting
    const rail = s.box("WallRail", 36000, 300, 150);
    s.soften(rail, 32, 30);
    s.at(rail, { y: 4300, z: 1080 });
    paint(rail, "wood", 0xfffaf0, 0.56);

    // Framed cute playroom posters framing the left & right flanks cleanly below the title & sticker slot
    const posterL = buildFramedPoster("PropPosterL", "PosterArtL", 1600, 1980, -5600, 4260, 1180);
    const posterR = buildFramedPoster("PropPosterR", "PosterArtR", 1620, 1620, 2000, 4260, 1140);

    // Subtle cheerful fabric bunting high along the upper wall
    const bunting = buildBunting(4220, 3850);

    // Stitched play mat centred slightly toward the camera; model -Y is scene +Z.
    const border = s.extrude("MatBorder", s.rect(8040, 4790, 500), 34);
    s.soften(border, 16, 30);
    s.at(border, { y: -425, z: -40 });
    paint(border, "fabric", MAT_BORDER, 0.86);

    const mat = s.extrude("MatTop", s.rect(7620, 4370, 420), 40);
    s.at(mat, { y: -425, z: -40 });
    paint(mat, "fabric", MAT_TOP, 0.88);

    // Molded screwdriver tool pad with subtle raised rim, bottom right of the mat.
    const padRim = s.extrude("ToolPadRim", s.rect(1280, 480, 220), 28);
    s.soften(padRim, 14, 30);
    s.at(padRim, { x: 2150, y: -2080, z: 0 });
    paint(padRim, "plastic", TOOL_RIM, 0.42);
    const pad = s.extrude("ToolPad", s.rect(1180, 396, 184), 32);
    s.at(pad, { x: 2150, y: -2080, z: 0 });
    paint(pad, "plastic", TOOL_PAD, 0.48);

    // Playful wooden blocks with rounded pips on both sides of the table
    const blocks: s.Part[] = [
        block("BlockPink", 360, -4560, 1480, -40, 12, PINK, 0xffc6d4, 52),
        block("BlockYellow", 250, -4520, 1480, 320, -18, YELLOW, 0xffe89e, 38),
        block("BlockGreen", 310, -4890, 960, -40, 26, GREEN, 0xc3ebb7, 46),
        block("BlockCyan", 340, 4560, 1440, -40, -14, CYAN, 0xb0e4f5, 48),
        block("BlockPinkSmall", 230, 4540, 1460, 300, 18, PINK, 0xffc6d4, 34),
        block("BlockYellowSmall", 210, 4860, 1000, -40, -24, YELLOW, 0xffe89e, 30),
    ];

    // Charming playroom workbench props safely outside the parts tray & HUD buttons
    const plant = buildSucculent(-3780, 2850, -40);
    const cup = buildCrayonCup(4580, 2680, -40);
    const boltTray = buildSpareBoltSaucer(3280, 2880, -40);
    const pencil = buildPencil(1200, 2680, 8, 8);

    const root = s.group(
        "Stage",
        table,
        apron,
        wall,
        wainscot,
        rail,
        posterL,
        posterR,
        bunting,
        border,
        mat,
        padRim,
        pad,
        ...blocks,
        plant,
        cup,
        boltTray,
        pencil,
    );
    return root.mesh;
}
