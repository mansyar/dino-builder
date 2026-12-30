// Sarcosuchus toy: friendly giant crocodile from the same toy family as the dinos.
// Low, long navy armored body with cream belly and two rows of bumpy leaf-green dorsal scutes,
// a long rounded snout with a bulbous nose, cream lower jaw and interlocking ivory teeth, raised
// eyes with brows on top of the skull, four short sturdy cyan legs with pink screws, and a long
// scute-crested tail with a red tip. Same rig layout as every dino: PartBody, PartHead, PartTail,
// PartLegFL/FR/BL/BR, Screw* groups, Screwdriver.
import { Object3D, Vector2, Vector3 } from "three";
import * as s from "clay/modeling";
import {
    BELLY,
    CREAM,
    CYAN,
    CYAN_DARK,
    CYAN_LIGHT,
    HORN,
    HORN_TIP,
    INK,
    MOUTH,
    NAVY,
    NAVY_DEEP,
    NAVY_TRIM,
    PINK,
    RED,
    RED_DARK,
    TOOTH,
    ball,
    buildBolt,
    buildDriver,
    buildWrench,
    buildEye,
    buildScrew,
    cheekBlush,
    claw,
    ellipsoid,
    limbCollar,
    openPath,
    paint,
    scutes,
} from "./kit";

// One rounded ivory tooth; up = true points upward (lower jaw), false hangs down (upper jaw).
function tooth(name: string, x: number, y: number, z: number, dia: number, len: number, up: boolean, color: number): s.Part {
    const c = s.cone(name, dia, len, 14);
    s.fillet(c, 6, "top");
    s.at(c, { x: x, y: y, z: z, rz: up ? 0 : 180 });
    return paint(c, color, 0.24);
}

function buildBody(): s.Part {
    // Low and long, and narrower front-to-back than wide so the stubby legs and their screws
    // stand clearly proud of the flanks.
    const shell = s.loft("Shell", [
        s.station(300, 540, 420, 10, 0, 2.6),
        s.station(370, 740, 490, 10, 0, 2.8),
        s.station(470, 870, 520, 0, 0, 3.0),
        s.station(570, 850, 510, 0, 0, 3.0),
        s.station(640, 710, 440, 10, 0, 2.85),
        s.station(690, 540, 360, 20, 0, 2.7),
    ]);
    paint(shell, NAVY, 0.28);
    const parts: s.Part[] = [shell];

    // Warm cream belly plate peeking out along the bottom
    parts.push(paint(ellipsoid("Belly", 760, 420, 220, new Vector3(0, 0, 380)), BELLY, 0.34));

    // Molded neck & tail socket rings tucked cleanly into the torso ends
    const frontRim = s.at(s.torus("FrontRim", 290, 26), { x: 355, y: 0, z: 540, ry: 78 });
    parts.push(paint(frontRim, NAVY_DEEP, 0.32));
    const backRim = s.at(s.torus("BackRim", 286, 26), { x: -355, y: 0, z: 505, ry: -82 });
    parts.push(paint(backRim, NAVY_DEEP, 0.32));

    // Two rows of bumpy leaf-green armor scutes with dark cyan collars along the back
    const rows: number[][] = [
        [250, -54, 664, 96],
        [250, 54, 664, 96],
        [155, -60, 686, 118],
        [155, 60, 686, 118],
        [55, -62, 696, 128],
        [55, 62, 696, 128],
        [-45, -62, 694, 128],
        [-45, 62, 694, 128],
        [-145, -60, 686, 122],
        [-145, 60, 686, 122],
        [-245, -54, 670, 108],
        [-245, 54, 670, 108],
        [-330, -46, 638, 92],
        [-330, 46, 638, 92],
    ];
    for (const b of scutes(rows, HORN, CYAN_DARK)) {
        parts.push(b);
    }

    // Cream body screw on the belly, facing the camera
    const screw = buildBolt("ScrewBody", CREAM, new Vector3(40, -268, 470), new Vector3(0, -1, 0.14));
    parts.push(screw[0] ?? shell, screw[1] ?? shell);
    return s.group("PartBody", ...parts);
}

function buildHead(): s.Part {
    const parts: s.Part[] = [];

    // Wide rounded skull dome
    const skull = ellipsoid("Skull", 340, 262, 190, new Vector3(20, 0, 34));
    parts.push(paint(skull, NAVY, 0.28));

    // Long flat upper snout with a bulbous nose (top view outline, extruded and softened)
    const upperOutline = s.poly([
        new Vector2(-150, -118),
        new Vector2(-60, -132),
        new Vector2(90, -100),
        new Vector2(260, -72),
        new Vector2(430, -58),
        new Vector2(580, -72),
        new Vector2(640, -44),
        new Vector2(652, 0),
        new Vector2(640, 44),
        new Vector2(580, 72),
        new Vector2(430, 58),
        new Vector2(260, 72),
        new Vector2(90, 100),
        new Vector2(-60, 132),
        new Vector2(-150, 118),
    ], 34);
    const upper = s.extrude("SnoutUpper", upperOutline, 132, { both: true });
    s.soften(upper, 40, 30);
    s.at(upper, { z: 26 });
    parts.push(paint(upper, NAVY, 0.28));

    // Cream lower jaw, slightly narrower, sitting below the snout
    const lowerOutline = s.poly([
        new Vector2(-110, -104),
        new Vector2(-20, -108),
        new Vector2(120, -84),
        new Vector2(300, -58),
        new Vector2(460, -44),
        new Vector2(590, -54),
        new Vector2(632, -30),
        new Vector2(642, 0),
        new Vector2(632, 30),
        new Vector2(590, 54),
        new Vector2(460, 44),
        new Vector2(300, 58),
        new Vector2(120, 84),
        new Vector2(-20, 108),
        new Vector2(-110, 104),
    ], 30);
    const lower = s.extrude("JawLower", lowerOutline, 84, { both: true });
    s.soften(lower, 32, 30);
    s.at(lower, { z: -62 });
    parts.push(paint(lower, BELLY, 0.34));

    // Dark mouth gap peeking between the jaws
    parts.push(paint(ellipsoid("Mouth", 520, 118, 56, new Vector3(270, 0, -32)), MOUTH, 0.6));

    // Cute staggered interlocking ivory croc teeth (friendly chunky toy proportions!)
    const upperTeeth: number[][] = [
        [185, 88, 56],
        [262, 74, 48],
        [340, 66, 54],
        [418, 60, 46],
        [496, 61, 54],
        [572, 68, 48],
        [626, 48, 42],
    ];
    for (const side of [-1, 1]) {
        for (const t of upperTeeth) {
            const tx = t[0] ?? 0;
            const len = t[2] ?? 50;
            parts.push(tooth("ToothUp", tx, side * (t[1] ?? 60), -18, 38, len, false, TOOTH));
        }
    }
    const lowerTeeth: number[][] = [
        [222, 74, 44],
        [302, 58, 50],
        [380, 50, 44],
        [458, 48, 50],
        [536, 53, 44],
        [604, 46, 40],
    ];
    for (const side of [-1, 1]) {
        for (const t of lowerTeeth) {
            const tx = t[0] ?? 0;
            const len = t[2] ?? 44;
            parts.push(tooth("ToothLow", tx, side * (t[1] ?? 50), -34, 34, len, true, TOOTH));
        }
    }

    for (const side of [-1, 1]) {
        // Raised eye bumps on top of the skull with glossy side-glancing eyes
        parts.push(paint(ellipsoid("Orbit", 116, 92, 64, new Vector3(96, side * 82, 122)), NAVY_TRIM, 0.3));
        for (const e of buildEye(side, new Vector3(106, side * 86, 88), 82, 46)) {
            parts.push(e);
        }
        parts.push(cheekBlush(side, new Vector3(16, 118, 8), 58, 36));
        // Nostril dots on the bulbous nose
        parts.push(paint(ball("Nostril", 26, new Vector3(630, side * 24, 86)), INK, 0.35));
    }

    // Small green crest bumps continuing the dorsal armor onto the back of the skull
    const crest: number[][] = [
        [-40, 122, 70],
        [-112, 116, 58],
    ];
    for (const c of crest) {
        const cx = c[0] ?? 0, cz = c[1] ?? 100, dia = c[2] ?? 60;
        parts.push(paint(ball("HeadCrest", dia, new Vector3(cx, 0, cz)), HORN, 0.3));
    }

    // Cream screw on the side of the skull, well clear of the eye
    const screw = buildScrew("ScrewHead", CREAM, new Vector3(-90, -110, 16), new Vector3(0, -1, 0.1));
    parts.push(screw[0] ?? skull, screw[1] ?? skull);
    return s.at(s.group("PartHead", ...parts), { x: 430, y: 0, z: 700 });
}

function buildTail(): s.Part {
    // Flows cleanly out of the torso rear height (z ≈ 505 world = -115 local) with zero step!
    const parts: s.Part[] = [];
    const tail = s.sweep("Tail", s.circle(316), openPath([
        new Vector3(85, 0, -108),
        new Vector3(-95, 0, -118),
        new Vector3(-295, 0, -148),
        new Vector3(-495, 0, -182),
        new Vector3(-665, 0, -192),
    ]), { scales: [[0, 1.0], [0.25, 0.9], [0.5, 0.72], [0.75, 0.48], [1, 0.14]] });
    paint(tail, NAVY, 0.28);
    parts.push(tail);

    // Cream underside stripe along the tail base
    parts.push(paint(ellipsoid("TailBelly", 420, 196, 108, new Vector3(-160, 0, -196)), BELLY, 0.36));

    // Two shrinking rows of green armor scutes running smoothly down the tail
    const rows: number[][] = [
        [-105, -32, 34, 92],
        [-105, 32, 34, 92],
        [-225, -30, 2, 84],
        [-225, 30, 2, 84],
        [-345, -26, -34, 76],
        [-345, 26, -34, 76],
        [-460, -22, -74, 66],
        [-460, 22, -74, 66],
        [-570, -16, -112, 54],
        [-570, 16, -112, 54],
        [-660, -12, -142, 44],
        [-660, 12, -142, 44],
    ];
    for (const b of scutes(rows, HORN, CYAN_DARK)) {
        parts.push(b);
    }

    // Rounded coral-red tail tip with a dark collar
    const tipCollar = s.at(s.torus("TipCollar", 104, 22), { x: -676, y: 0, z: -188, ry: -86 });
    parts.push(paint(tipCollar, RED_DARK, 0.34));
    parts.push(paint(ellipsoid("TailTip", 148, 88, 98, new Vector3(-724, 0, -184)), RED, 0.28));

    const screw = buildScrew("ScrewTail", CREAM, new Vector3(-115, -146, -118), new Vector3(0, -1, 0.08));
    parts.push(screw[0] ?? tail, screw[1] ?? tail);
    return s.at(s.group("PartTail", ...parts), { x: -430, y: 0, z: 620 });
}

// Short, chunky stubby croc leg (length 350, foot at z = 0 when the node sits at z = 350).
function buildLeg(name: string, x: number, y: number, z: number): s.Part {
    const o = y < 0 ? -1 : 1;
    const column = s.loft("Column", [
        s.station(-298, 270, 250, 6, 0, 2.35),
        s.station(-180, 240, 226, 0, 0, 2.35),
        s.station(-60, 268, 244, 0, 0, 2.4),
        s.station(30, 250, 228, 0, 0, 2.3),
    ]);
    paint(column, CYAN, 0.28);

    const cuff = limbCollar("AnkleCuff", 250, 32, -250, CYAN_LIGHT);
    const hipRing = limbCollar("HipRing", 262, 30, 4, CYAN_DARK);

    const foot = s.at(s.box("Foot", 380, 300, 128), { x: 34, z: -350 });
    s.soften(foot, 50, 30);
    paint(foot, CYAN, 0.28);

    const pad = s.at(s.cylinder("Pad", 270, 72), { z: 4 });
    s.fillet(pad, 20, "top");
    paint(pad, CYAN_LIGHT, 0.28);

    const parts: s.Part[] = [column, cuff, hipRing, foot, pad];
    for (const ty of [-88, 0, 88]) {
        parts.push(claw("Toe", 64, 98, new Vector3(190, ty, -290), HORN_TIP, -6));
    }
    const screw = (name === "LegBL" || name === "LegBR" ? buildBolt : buildScrew)("Screw" + name, PINK, new Vector3(0, 0, 70), new Vector3(0, o * 0.26, 0.966));
    parts.push(screw[0] ?? column, screw[1] ?? column);
    return s.at(s.group("Part" + name, ...parts), { x: x, y: y, z: z });
}

export default function bake(): Object3D {
    // 20 radial segments: about half the triangles of 32 with almost no visible difference on the toy shapes (phones benefit most).
    s.detail(20);
    const body = buildBody();
    const head = buildHead();
    const tail = buildTail();
    const legFL = buildLeg("LegFL", 235, -320, 350);
    const legFR = buildLeg("LegFR", 235, 320, 350);
    const legBL = buildLeg("LegBL", -225, -320, 350);
    const legBR = buildLeg("LegBR", -225, 320, 350);
    const driver = buildDriver();
    const wrench = buildWrench();
    const rig = s.group("DinoRig", body, head, tail, legFL, legFR, legBL, legBR, driver, wrench);
    return rig.mesh;
}
